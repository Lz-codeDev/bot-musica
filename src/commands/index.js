const { REST, Routes, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const config = require('../config');
const play = require('./play');
const controles = require('./controles');

function getControls(player, loop) {
  const row1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('prev').setEmoji('⏮️').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('pause').setEmoji(player.state.status === 'paused' ? '▶️' : '⏯️').setStyle(player.state.status === 'paused' ? ButtonStyle.Warning : ButtonStyle.Success),
    new ButtonBuilder().setCustomId('next').setEmoji('⏭️').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('loop').setEmoji('🔁').setStyle(loop === 'off' ? ButtonStyle.Secondary : ButtonStyle.Danger),
    new ButtonBuilder().setCustomId('stop').setEmoji('⏹️').setStyle(ButtonStyle.Danger)
  );
  const row2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('vol_down').setEmoji('🔉').setLabel('-10').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('vol_up').setEmoji('🔊').setLabel('+10').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('shuffle').setEmoji('🔀').setLabel('Shuffle').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('queue').setEmoji('📋').setLabel('Cola').setStyle(ButtonStyle.Secondary)
  );
  return [row1, row2];
}

function getEmbed(queue, song) {
  const vol = queue.volume;
  const bar = '▓'.repeat(Math.floor(vol / 10)) + '░'.repeat(10 - Math.floor(vol / 10));
  return new EmbedBuilder()
    .setTitle('🦈 SHARK MUSIC - Ahora Sonando')
    .setDescription(`**[${song.title}](${song.url})**\n👤 Pedido por: <@${song.requester}>\n⏱️ Duración: ${song.duration}\n🔁 Loop: ${queue.loop === 'off' ? 'Apagado' : queue.loop === 'song' ? 'Canción' : 'Cola'}\n🔊 Volumen: ${bar} ${vol}%`)
    .setThumbnail(song.thumbnail)
    .setColor(config.color)
    .setFooter({ text: 'SHARK ONLINE • Usa los botones para controlar' });
}

async function registerCommands() {
  const rest = new REST({ version: '10' }).setToken(config.token);
  await rest.put(Routes.applicationGuildCommands(config.clientId, config.guildId), {
    body: [
      play.data.toJSON(),
      controles.data.toJSON(),
      { name: 'volumen', description: '🔊 Cambiar volumen', options: [{ type: 4, name: 'nivel', description: '0-100', required: true, min_value: 0, max_value: 100 }] },
      { name: 'skip', description: '⏭️ Siguiente cancion' },
      { name: 'stop', description: '⏹️ Parar y salir' },
      { name: 'queue', description: '📋 Ver cola' },
      { name: 'loop', description: '🔁 Activar loop' }
    ]
  });
  console.log('Comandos listos ✅');
}

module.exports = { getControls, getEmbed, registerCommands, play, controles };