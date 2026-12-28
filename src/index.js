require('dotenv').config();
const { Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder } = require('discord.js');
const { joinVoiceChannel, createAudioPlayer, createAudioResource, AudioPlayerStatus } = require('@discordjs/voice');
const playdl = require('play-dl');
const ytdlexec = require('youtube-dl-exec');
const config = require('./config');
const { getControls, getEmbed, registerCommands, play, controles } = require('./commands/index');

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates, GatewayIntentBits.GuildMessages]
});

const queues = new Map();

const manager = {
  queues,
  createEmbed: (q, s) => getEmbed(q, s),
  createButtons: (q) => getControls(q.player, q.loop)[0],
  createVolumeRow: () => getControls({ state: { status: 'playing' } }, 'off')[1],

  async getSong(query, requester) {
    if (!query.startsWith('http')) {
      const results = await playdl.search(query, { limit: 1, source: { youtube: 'video' } });
      if (!results.length) throw new Error('No se encontro');
      return { title: results[0].title, url: results[0].url, thumbnail: results[0].thumbnails[0]?.url, duration: results[0].durationRaw, requester };
    }
    const info = await ytdlexec(query, { dumpSingleJson: true, noPlaylist: true, skipDownload: true });
    return { title: info.title, url: query, thumbnail: info.thumbnail, duration: info.duration_string, requester };
  },

  async createQueue(guildId, voiceChannel, textChannelId) {
    const connection = joinVoiceChannel({ channelId: voiceChannel.id, guildId, adapterCreator: voiceChannel.guild.voiceAdapterCreator });
    const player = createAudioPlayer();
    connection.subscribe(player);
    const queue = { songs: [], player, connection, volume: config.defaultVolume, loop: 'off', current: null, resource: null, textChannelId };
    queues.set(guildId, queue);
    player.on(AudioPlayerStatus.Idle, () => this.playNext(guildId, voiceChannel.guild.channels.cache.get(textChannelId)));
    player.on('error', () => this.playNext(guildId, voiceChannel.guild.channels.cache.get(textChannelId)));
    return queue;
  },

  async playNext(guildId, channel) {
    const queue = queues.get(guildId);
    if (!queue) return;
    if (queue.loop === 'song' && queue.current) {
      // repetir misma
    } else if (queue.loop === 'queue' && queue.current) {
      queue.songs.push(queue.current);
      queue.current = queue.songs.shift();
    } else {
      queue.current = queue.songs.shift();
    }
    if (!queue.current) return;
    try {
      const stream = ytdlexec.exec(queue.current.url, { output: '-', format: 'bestaudio', quiet: true }, { stdio: ['ignore', 'pipe', 'ignore'] });
      const resource = createAudioResource(stream.stdout, { inlineVolume: true });
      resource.volume.setVolume(queue.volume / 100);
      queue.resource = resource;
      queue.player.play(resource);
      await channel.send({ embeds: [getEmbed(queue, queue.current)], components: getControls(queue.player, queue.loop) });
    } catch (e) {
      console.log('Error yt-dlp, usando play-dl', e.message);
      const stream = await playdl.stream(queue.current.url);
      const resource = createAudioResource(stream.stream, { inputType: stream.type, inlineVolume: true });
      resource.volume.setVolume(queue.volume / 100);
      queue.resource = resource;
      queue.player.play(resource);
    }
  }
};

client.on('interactionCreate', async (interaction) => {
  if (interaction.isChatInputCommand()) {
    if (interaction.commandName === 'play') return play.execute(interaction, manager);
    if (interaction.commandName === 'controles') return controles.execute(interaction, manager);
    if (interaction.commandName === 'volumen') {
      const vol = interaction.options.getInteger('nivel');
      const q = queues.get(interaction.guildId);
      if (!q) return interaction.reply({ content: 'No hay nada sonando', ephemeral: true });
      q.volume = vol; if (q.resource) q.resource.volume.setVolume(vol / 100);
      return interaction.reply({ content: `🔊 Volumen: ${vol}%` });
    }
    if (interaction.commandName === 'skip') { const q = queues.get(interaction.guildId); if (q) q.player.stop(); return interaction.reply({ content: '⏭️ Siguiente' }); }
    if (interaction.commandName === 'stop') { const q = queues.get(interaction.guildId); if (q) { q.songs = []; q.player.stop(); q.connection.destroy(); queues.delete(interaction.guildId); } return interaction.reply({ content: '⏹️ Detenido' }); }
    if (interaction.commandName === 'loop') { const q = queues.get(interaction.guildId); if (q) { q.loop = q.loop === 'off' ? 'song' : q.loop === 'song' ? 'queue' : 'off'; return interaction.reply({ content: `🔁 Loop: ${q.loop}` }); } }
    if (interaction.commandName === 'queue') { const q = queues.get(interaction.guildId); return interaction.reply({ content: q ? q.songs.map((s, i) => `${i + 1}. ${s.title}`).join('\n') || 'Cola vacia' : 'No hay cola', ephemeral: true }); }
  }

  if (interaction.isButton()) {
    const q = queues.get(interaction.guildId);
    if (!q || !q.current) return interaction.reply({ content: 'No hay nada sonando', ephemeral: true });
    if (interaction.customId === 'pause') { if (q.player.state.status === AudioPlayerStatus.Playing) q.player.pause(); else q.player.unpause(); }
    if (interaction.customId === 'next') q.player.stop();
    if (interaction.customId === 'prev') q.player.stop();
    if (interaction.customId === 'stop') { q.songs = []; q.player.stop(); q.connection.destroy(); queues.delete(interaction.guildId); return interaction.reply({ content: '⏹️ Bot detenido' }); }
    if (interaction.customId === 'loop') { q.loop = q.loop === 'off' ? 'song' : q.loop === 'song' ? 'queue' : 'off'; }
    if (interaction.customId === 'vol_up') { q.volume = Math.min(100, q.volume + 10); if (q.resource) q.resource.volume.setVolume(q.volume / 100); }
    if (interaction.customId === 'vol_down') { q.volume = Math.max(0, q.volume - 10); if (q.resource) q.resource.volume.setVolume(q.volume / 100); }
    if (interaction.customId === 'shuffle') { q.songs.sort(() => Math.random() - 0.5); }
    if (interaction.customId === 'queue') { return interaction.reply({ content: q.songs.map((s, i) => `${i + 1}. ${s.title}`).join('\n') || 'Cola vacia', ephemeral: true }); }
    await interaction.update({ embeds: [getEmbed(q, q.current)], components: getControls(q.player, q.loop) });
  }
});

client.once('ready', async () => {
  console.log(`🦈 SHARK MUSIC listo como ${client.user.tag}`);
  await registerCommands();
});

client.login(config.token);