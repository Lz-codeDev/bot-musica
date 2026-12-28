const { SlashCommandBuilder } = require('discord.js');
module.exports = {
  data: new SlashCommandBuilder()
    .setName('play')
    .setDescription('Poner musica')
    .addStringOption(o => o.setName('cancion').setDescription('Nombre o link de YouTube').setRequired(true)),
  async execute(interaction, manager) {
    const query = interaction.options.getString('cancion');
    const vc = interaction.member.voice.channel;
    if (!vc) return interaction.reply({ content: 'Metete a un canal de voz primero', ephemeral: true });
    await interaction.deferReply();
    try {
      const song = await manager.getSong(query, interaction.user.id);
      let queue = manager.queues.get(interaction.guildId);
      if (!queue) queue = await manager.createQueue(interaction.guildId, vc, interaction.channelId);
      queue.songs.push(song);
      if (!queue.current) {
        await manager.playNext(interaction.guildId, interaction.channel);
        await interaction.editReply({ content: 'Reproduciendo: ' + song.title });
      } else {
        await interaction.editReply({ content: 'Agregado a la cola: ' + song.title });
      }
    } catch (e) {
      console.log(e);
      await interaction.editReply({ content: 'Error al buscar la cancion' });
    }
  }
};
