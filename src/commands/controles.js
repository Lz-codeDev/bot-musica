const { SlashCommandBuilder } = require('discord.js');
module.exports = {
  data: new SlashCommandBuilder()
    .setName('controles')
    .setDescription('Mostrar controles de musica'),
  async execute(interaction, manager) {
    const queue = manager.queues.get(interaction.guildId);
    if (!queue || !queue.current) return interaction.reply({ content: 'No hay nada sonando', ephemeral: true });
    await interaction.reply({ embeds: [manager.createEmbed(queue, queue.current)], components: [manager.createButtons(queue), manager.createVolumeRow()] });
  }
};
