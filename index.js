
const { Client, GatewayIntentBits, PermissionsBitField, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, ChannelType, ActivityType } = require('discord.js');
const fs = require('fs');
const path = require('path');
const moment = require('moment');

// إعداد البوت
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildBans,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildPresences,
        GatewayIntentBits.DirectMessages
    ]
});

// تخزين البيانات
let serverData = {};
let autoReplies = {};
let ticketChannels = {};
let moderationLogs = {};

// تحميل البيانات
function loadData() {
    try {
        if (fs.existsSync('serverData.json')) {
            serverData = JSON.parse(fs.readFileSync('serverData.json', 'utf8'));
        }
        if (fs.existsSync('autoReplies.json')) {
            autoReplies = JSON.parse(fs.readFileSync('autoReplies.json', 'utf8'));
        }
        if (fs.existsSync('ticketChannels.json')) {
            ticketChannels = JSON.parse(fs.readFileSync('ticketChannels.json', 'utf8'));
        }
        if (fs.existsSync('moderationLogs.json')) {
            moderationLogs = JSON.parse(fs.readFileSync('moderationLogs.json', 'utf8'));
        }
    } catch (error) {
        console.error('خطأ في تحميل البيانات:', error);
    }
}

// حفظ البيانات
function saveData() {
    try {
        fs.writeFileSync('serverData.json', JSON.stringify(serverData, null, 2));
        fs.writeFileSync('autoReplies.json', JSON.stringify(autoReplies, null, 2));
        fs.writeFileSync('ticketChannels.json', JSON.stringify(ticketChannels, null, 2));
        fs.writeFileSync('moderationLogs.json', JSON.stringify(moderationLogs, null, 2));
    } catch (error) {
        console.error('خطأ في حفظ البيانات:', error);
    }
}

// دالة للتحقق من الصلاحيات
function hasPermission(member, permission) {
    return member.permissions.has(permission);
}

// دالة إنشاء Embed
function createEmbed(title, description, color = '#0099ff') {
    return new EmbedBuilder()
        .setTitle(title)
        .setDescription(description)
        .setColor(color)
        .setTimestamp()
        .setFooter({ text: 'Advanced Discord Bot' });
}

// الأوامر الإدارية والعضوية
const commands = {
    // أوامر الإدارة - المستوى العالي (1-20)
    '/ban': async (message, args) => {
        if (!hasPermission(message.member, PermissionsBitField.Flags.BanMembers)) {
            return message.reply('❌ ليس لديك صلاحية حظر الأعضاء');
        }
        const user = message.mentions.users.first();
        if (!user) return message.reply('❌ يجب ذكر المستخدم');
        const reason = args.slice(1).join(' ') || 'لم يتم تحديد السبب';
        
        try {
            await message.guild.members.ban(user, { reason });
            const embed = createEmbed('🔨 تم حظر العضو', `تم حظر ${user.tag}\nالسبب: ${reason}`, '#ff0000');
            message.reply({ embeds: [embed] });
            logModeration(message.guild.id, 'ban', user.id, message.author.id, reason);
        } catch (error) {
            message.reply('❌ حدث خطأ أثناء حظر العضو');
        }
    },

    '/unban': async (message, args) => {
        if (!hasPermission(message.member, PermissionsBitField.Flags.BanMembers)) {
            return message.reply('❌ ليس لديك صلاحية إلغاء حظر الأعضاء');
        }
        const userId = args[0];
        if (!userId) return message.reply('❌ يجب إدخال ID المستخدم');
        
        try {
            await message.guild.members.unban(userId);
            const embed = createEmbed('✅ تم إلغاء الحظر', `تم إلغاء حظر المستخدم: ${userId}`, '#00ff00');
            message.reply({ embeds: [embed] });
        } catch (error) {
            message.reply('❌ حدث خطأ أثناء إلغاء الحظر');
        }
    },

    '/kick': async (message, args) => {
        if (!hasPermission(message.member, PermissionsBitField.Flags.KickMembers)) {
            return message.reply('❌ ليس لديك صلاحية طرد الأعضاء');
        }
        const user = message.mentions.users.first();
        if (!user) return message.reply('❌ يجب ذكر المستخدم');
        const reason = args.slice(1).join(' ') || 'لم يتم تحديد السبب';
        
        try {
            const member = message.guild.members.cache.get(user.id);
            await member.kick(reason);
            const embed = createEmbed('👢 تم طرد العضو', `تم طرد ${user.tag}\nالسبب: ${reason}`, '#ff8800');
            message.reply({ embeds: [embed] });
            logModeration(message.guild.id, 'kick', user.id, message.author.id, reason);
        } catch (error) {
            message.reply('❌ حدث خطأ أثناء طرد العضو');
        }
    },

    '/mute': async (message, args) => {
        if (!hasPermission(message.member, PermissionsBitField.Flags.ModerateMembers)) {
            return message.reply('❌ ليس لديك صلاحية كتم الأعضاء');
        }
        const user = message.mentions.users.first();
        if (!user) return message.reply('❌ يجب ذكر المستخدم');
        const duration = args[1] || '10m';
        const reason = args.slice(2).join(' ') || 'لم يتم تحديد السبب';
        
        try {
            const member = message.guild.members.cache.get(user.id);
            const time = parseDuration(duration);
            await member.timeout(time, reason);
            const embed = createEmbed('🔇 تم كتم العضو', `تم كتم ${user.tag} لمدة ${duration}\nالسبب: ${reason}`, '#ffaa00');
            message.reply({ embeds: [embed] });
            logModeration(message.guild.id, 'mute', user.id, message.author.id, reason);
        } catch (error) {
            message.reply('❌ حدث خطأ أثناء كتم العضو');
        }
    },

    '/unmute': async (message, args) => {
        if (!hasPermission(message.member, PermissionsBitField.Flags.ModerateMembers)) {
            return message.reply('❌ ليس لديك صلاحية إلغاء كتم الأعضاء');
        }
        const user = message.mentions.users.first();
        if (!user) return message.reply('❌ يجب ذكر المستخدم');
        
        try {
            const member = message.guild.members.cache.get(user.id);
            await member.timeout(null);
            const embed = createEmbed('🔊 تم إلغاء الكتم', `تم إلغاء كتم ${user.tag}`, '#00ff00');
            message.reply({ embeds: [embed] });
        } catch (error) {
            message.reply('❌ حدث خطأ أثناء إلغاء الكتم');
        }
    },

    '/warn': async (message, args) => {
        if (!hasPermission(message.member, PermissionsBitField.Flags.ModerateMembers)) {
            return message.reply('❌ ليس لديك صلاحية تحذير الأعضاء');
        }
        const user = message.mentions.users.first();
        if (!user) return message.reply('❌ يجب ذكر المستخدم');
        const reason = args.slice(1).join(' ') || 'لم يتم تحديد السبب';
        
        if (!serverData[message.guild.id]) serverData[message.guild.id] = {};
        if (!serverData[message.guild.id].warnings) serverData[message.guild.id].warnings = {};
        if (!serverData[message.guild.id].warnings[user.id]) serverData[message.guild.id].warnings[user.id] = [];
        
        serverData[message.guild.id].warnings[user.id].push({
            reason,
            moderator: message.author.id,
            date: new Date().toISOString()
        });
        
        const embed = createEmbed('⚠️ تم تحذير العضو', `تم تحذير ${user.tag}\nالسبب: ${reason}\nعدد التحذيرات: ${serverData[message.guild.id].warnings[user.id].length}`, '#ffdd00');
        message.reply({ embeds: [embed] });
        saveData();
        logModeration(message.guild.id, 'warn', user.id, message.author.id, reason);
    },

    '/warnings': async (message, args) => {
        const user = message.mentions.users.first() || message.author;
        if (!serverData[message.guild.id] || !serverData[message.guild.id].warnings || !serverData[message.guild.id].warnings[user.id]) {
            return message.reply('❌ لا توجد تحذيرات لهذا المستخدم');
        }
        
        const warnings = serverData[message.guild.id].warnings[user.id];
        let description = '';
        warnings.forEach((warn, index) => {
            description += `**${index + 1}.** ${warn.reason}\n**المشرف:** <@${warn.moderator}>\n**التاريخ:** ${moment(warn.date).format('DD/MM/YYYY HH:mm')}\n\n`;
        });
        
        const embed = createEmbed(`⚠️ تحذيرات ${user.tag}`, description, '#ffdd00');
        message.reply({ embeds: [embed] });
    },

    '/clearwarnings': async (message, args) => {
        if (!hasPermission(message.member, PermissionsBitField.Flags.Administrator)) {
            return message.reply('❌ ليس لديك صلاحية إدارية');
        }
        const user = message.mentions.users.first();
        if (!user) return message.reply('❌ يجب ذكر المستخدم');
        
        if (serverData[message.guild.id] && serverData[message.guild.id].warnings) {
            delete serverData[message.guild.id].warnings[user.id];
        }
        
        const embed = createEmbed('✅ تم مسح التحذيرات', `تم مسح جميع تحذيرات ${user.tag}`, '#00ff00');
        message.reply({ embeds: [embed] });
        saveData();
    },

    '/clear': async (message, args) => {
        if (!hasPermission(message.member, PermissionsBitField.Flags.ManageMessages)) {
            return message.reply('❌ ليس لديك صلاحية إدارة الرسائل');
        }
        const amount = parseInt(args[0]) || 10;
        if (amount < 1 || amount > 100) return message.reply('❌ يجب أن يكون العدد بين 1 و 100');
        
        try {
            await message.channel.bulkDelete(amount + 1);
            const embed = createEmbed('🗑️ تم حذف الرسائل', `تم حذف ${amount} رسالة`, '#ff6600');
            const reply = await message.channel.send({ embeds: [embed] });
            setTimeout(() => reply.delete(), 5000);
        } catch (error) {
            message.reply('❌ حدث خطأ أثناء حذف الرسائل');
        }
    },

    '/lock': async (message, args) => {
        if (!hasPermission(message.member, PermissionsBitField.Flags.ManageChannels)) {
            return message.reply('❌ ليس لديك صلاحية إدارة القنوات');
        }
        
        try {
            await message.channel.permissionOverwrites.edit(message.guild.roles.everyone, {
                SendMessages: false
            });
            const embed = createEmbed('🔒 تم قفل القناة', 'تم قفل القناة للجميع', '#ff0000');
            message.reply({ embeds: [embed] });
        } catch (error) {
            message.reply('❌ حدث خطأ أثناء قفل القناة');
        }
    },

    '/unlock': async (message, args) => {
        if (!hasPermission(message.member, PermissionsBitField.Flags.ManageChannels)) {
            return message.reply('❌ ليس لديك صلاحية إدارة القنوات');
        }
        
        try {
            await message.channel.permissionOverwrites.edit(message.guild.roles.everyone, {
                SendMessages: null
            });
            const embed = createEmbed('🔓 تم فتح القناة', 'تم فتح القناة للجميع', '#00ff00');
            message.reply({ embeds: [embed] });
        } catch (error) {
            message.reply('❌ حدث خطأ أثناء فتح القناة');
        }
    },

    '/slowmode': async (message, args) => {
        if (!hasPermission(message.member, PermissionsBitField.Flags.ManageChannels)) {
            return message.reply('❌ ليس لديك صلاحية إدارة القنوات');
        }
        const seconds = parseInt(args[0]) || 0;
        if (seconds < 0 || seconds > 21600) return message.reply('❌ يجب أن يكون الوقت بين 0 و 21600 ثانية');
        
        try {
            await message.channel.setRateLimitPerUser(seconds);
            const embed = createEmbed('🐌 تم تعديل السلومود', `تم تعيين السلومود إلى ${seconds} ثانية`, '#0099ff');
            message.reply({ embeds: [embed] });
        } catch (error) {
            message.reply('❌ حدث خطأ أثناء تعديل السلومود');
        }
    },

    '/role': async (message, args) => {
        if (!hasPermission(message.member, PermissionsBitField.Flags.ManageRoles)) {
            return message.reply('❌ ليس لديك صلاحية إدارة الأدوار');
        }
        const action = args[0];
        const user = message.mentions.users.first();
        const roleName = args.slice(2).join(' ');
        
        if (!user || !roleName) return message.reply('❌ يجب ذكر المستخدم واسم الرول');
        
        const role = message.guild.roles.cache.find(r => r.name === roleName);
        if (!role) return message.reply('❌ لم يتم العثور على الرول');
        
        const member = message.guild.members.cache.get(user.id);
        
        try {
            if (action === 'add') {
                await member.roles.add(role);
                const embed = createEmbed('✅ تم إضافة الرول', `تم إضافة رول ${role.name} للمستخدم ${user.tag}`, '#00ff00');
                message.reply({ embeds: [embed] });
            } else if (action === 'remove') {
                await member.roles.remove(role);
                const embed = createEmbed('✅ تم إزالة الرول', `تم إزالة رول ${role.name} من المستخدم ${user.tag}`, '#ff6600');
                message.reply({ embeds: [embed] });
            }
        } catch (error) {
            message.reply('❌ حدث خطأ أثناء تعديل الرول');
        }
    },

    '/createrole': async (message, args) => {
        if (!hasPermission(message.member, PermissionsBitField.Flags.ManageRoles)) {
            return message.reply('❌ ليس لديك صلاحية إدارة الأدوار');
        }
        const roleName = args.join(' ');
        if (!roleName) return message.reply('❌ يجب إدخال اسم الرول');
        
        try {
            const role = await message.guild.roles.create({
                name: roleName,
                color: '#0099ff',
                reason: `تم إنشاؤه بواسطة ${message.author.tag}`
            });
            const embed = createEmbed('✅ تم إنشاء الرول', `تم إنشاء رول جديد: ${role.name}`, '#00ff00');
            message.reply({ embeds: [embed] });
        } catch (error) {
            message.reply('❌ حدث خطأ أثناء إنشاء الرول');
        }
    },

    '/deleterole': async (message, args) => {
        if (!hasPermission(message.member, PermissionsBitField.Flags.ManageRoles)) {
            return message.reply('❌ ليس لديك صلاحية إدارة الأدوار');
        }
        const roleName = args.join(' ');
        if (!roleName) return message.reply('❌ يجب إدخال اسم الرول');
        
        const role = message.guild.roles.cache.find(r => r.name === roleName);
        if (!role) return message.reply('❌ لم يتم العثور على الرول');
        
        try {
            await role.delete();
            const embed = createEmbed('✅ تم حذف الرول', `تم حذف الرول: ${roleName}`, '#ff0000');
            message.reply({ embeds: [embed] });
        } catch (error) {
            message.reply('❌ حدث خطأ أثناء حذف الرول');
        }
    },

    '/nuke': async (message, args) => {
        if (!hasPermission(message.member, PermissionsBitField.Flags.Administrator)) {
            return message.reply('❌ ليس لديك صلاحية إدارية');
        }
        
        const embed = createEmbed('💣 تأكيد النسف', 'هل أنت متأكد من نسف هذه القناة؟ اكتب "تأكيد" خلال 10 ثوانٍ', '#ff0000');
        const reply = await message.reply({ embeds: [embed] });
        
        const filter = m => m.author.id === message.author.id && m.content === 'تأكيد';
        const collector = message.channel.createMessageCollector({ filter, time: 10000, max: 1 });
        
        collector.on('collect', async () => {
            try {
                const channelName = message.channel.name;
                const channelPosition = message.channel.position;
                await message.channel.delete();
                
                const newChannel = await message.guild.channels.create({
                    name: channelName,
                    type: ChannelType.GuildText,
                    position: channelPosition
                });
                
                const nukeEmbed = createEmbed('💥 تم نسف القناة', 'تم نسف القناة وإنشاؤها من جديد', '#ff0000');
                newChannel.send({ embeds: [nukeEmbed] });
            } catch (error) {
                console.error('خطأ في نسف القناة:', error);
            }
        });
    },

    '/serverinfo': async (message, args) => {
        const guild = message.guild;
        const embed = new EmbedBuilder()
            .setTitle(`معلومات الخادم: ${guild.name}`)
            .setThumbnail(guild.iconURL())
            .addFields(
                { name: 'المالك', value: `<@${guild.ownerId}>`, inline: true },
                { name: 'الأعضاء', value: guild.memberCount.toString(), inline: true },
                { name: 'القنوات', value: guild.channels.cache.size.toString(), inline: true },
                { name: 'الأدوار', value: guild.roles.cache.size.toString(), inline: true },
                { name: 'تاريخ الإنشاء', value: moment(guild.createdAt).format('DD/MM/YYYY'), inline: true },
                { name: 'مستوى التحقق', value: guild.verificationLevel.toString(), inline: true }
            )
            .setColor('#0099ff')
            .setTimestamp();
            
        message.reply({ embeds: [embed] });
    },

    '/userinfo': async (message, args) => {
        const user = message.mentions.users.first() || message.author;
        const member = message.guild.members.cache.get(user.id);
        
        const embed = new EmbedBuilder()
            .setTitle(`معلومات المستخدم: ${user.tag}`)
            .setThumbnail(user.displayAvatarURL())
            .addFields(
                { name: 'الاسم', value: user.username, inline: true },
                { name: 'التاق', value: `#${user.discriminator}`, inline: true },
                { name: 'الآيدي', value: user.id, inline: true },
                { name: 'انضم للخادم', value: moment(member.joinedAt).format('DD/MM/YYYY'), inline: true },
                { name: 'إنشاء الحساب', value: moment(user.createdAt).format('DD/MM/YYYY'), inline: true },
                { name: 'الأدوار', value: member.roles.cache.filter(r => r.name !== '@everyone').map(r => r.name).join(', ') || 'لا يوجد', inline: false }
            )
            .setColor(member.displayHexColor)
            .setTimestamp();
            
        message.reply({ embeds: [embed] });
    },

    // أوامر البرودكاست (21-25)
    '/broadcast': async (message, args) => {
        if (!hasPermission(message.member, PermissionsBitField.Flags.Administrator)) {
            return message.reply('❌ ليس لديك صلاحية إدارية');
        }
        const messageContent = args.join(' ');
        if (!messageContent) return message.reply('❌ يجب إدخال الرسالة');
        
        const embed = createEmbed('📢 برودكاست عام', messageContent, '#ff6600');
        
        message.guild.channels.cache.forEach(channel => {
            if (channel.type === ChannelType.GuildText && channel.permissionsFor(client.user).has('SendMessages')) {
                channel.send({ embeds: [embed] }).catch(() => {});
            }
        });
        
        message.reply('✅ تم إرسال البرودكاست لجميع القنوات');
    },

    '/dmbroadcast': async (message, args) => {
        if (!hasPermission(message.member, PermissionsBitField.Flags.Administrator)) {
            return message.reply('❌ ليس لديك صلاحية إدارية');
        }
        const messageContent = args.join(' ');
        if (!messageContent) return message.reply('❌ يجب إدخال الرسالة');
        
        const embed = createEmbed('📩 رسالة خاصة من الخادم', messageContent, '#9900ff');
        
        let sentCount = 0;
        const members = await message.guild.members.fetch();
        
        for (const member of members.values()) {
            if (!member.user.bot) {
                try {
                    await member.send({ embeds: [embed] });
                    sentCount++;
                } catch (error) {
                    // تجاهل الأخطاء
                }
            }
        }
        
        message.reply(`✅ تم إرسال الرسالة الخاصة إلى ${sentCount} عضو`);
    },

    '/announce': async (message, args) => {
        if (!hasPermission(message.member, PermissionsBitField.Flags.ManageMessages)) {
            return message.reply('❌ ليس لديك صلاحية إدارة الرسائل');
        }
        const channelMention = message.mentions.channels.first();
        if (!channelMention) return message.reply('❌ يجب ذكر القناة');
        
        const messageContent = args.slice(1).join(' ');
        if (!messageContent) return message.reply('❌ يجب إدخال الرسالة');
        
        const embed = createEmbed('📣 إعلان هام', messageContent, '#00ff99');
        channelMention.send({ embeds: [embed] });
        message.reply('✅ تم إرسال الإعلان');
    },

    '/embedbroadcast': async (message, args) => {
        if (!hasPermission(message.member, PermissionsBitField.Flags.Administrator)) {
            return message.reply('❌ ليس لديك صلاحية إدارية');
        }
        
        const title = args.slice(0, args.indexOf('|')).join(' ');
        const description = args.slice(args.indexOf('|') + 1).join(' ');
        
        if (!title || !description) return message.reply('❌ الاستخدام: /embedbroadcast العنوان | الوصف');
        
        const embed = new EmbedBuilder()
            .setTitle(title)
            .setDescription(description)
            .setColor('#ff3366')
            .setTimestamp()
            .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() });
        
        message.guild.channels.cache.forEach(channel => {
            if (channel.type === ChannelType.GuildText && channel.permissionsFor(client.user).has('SendMessages')) {
                channel.send({ embeds: [embed] }).catch(() => {});
            }
        });
        
        message.reply('✅ تم إرسال الإمبد برودكاست لجميع القنوات');
    },

    '/rolebroadcast': async (message, args) => {
        if (!hasPermission(message.member, PermissionsBitField.Flags.Administrator)) {
            return message.reply('❌ ليس لديك صلاحية إدارية');
        }
        const roleName = args[0];
        const messageContent = args.slice(1).join(' ');
        
        if (!roleName || !messageContent) return message.reply('❌ الاستخدام: /rolebroadcast اسم_الرول الرسالة');
        
        const role = message.guild.roles.cache.find(r => r.name === roleName);
        if (!role) return message.reply('❌ لم يتم العثور على الرول');
        
        const embed = createEmbed('📢 رسالة للرول', messageContent, role.hexColor);
        
        let sentCount = 0;
        role.members.forEach(async member => {
            try {
                await member.send({ embeds: [embed] });
                sentCount++;
            } catch (error) {
                // تجاهل الأخطاء
            }
        });
        
        setTimeout(() => {
            message.reply(`✅ تم إرسال الرسالة إلى ${sentCount} عضو من رول ${role.name}`);
        }, 2000);
    },

    // أوامر التذاكر (26-35)
    '/ticket': async (message, args) => {
        const embed = createEmbed('🎫 إنشاء تذكرة', 'اضغط على الزر أدناه لإنشاء تذكرة جديدة', '#0099ff');
        
        const button = new ButtonBuilder()
            .setCustomId('create_ticket')
            .setLabel('إنشاء تذكرة')
            .setEmoji('🎫')
            .setStyle(ButtonStyle.Primary);
            
        const row = new ActionRowBuilder().addComponents(button);
        
        message.channel.send({ embeds: [embed], components: [row] });
        message.delete();
    },

    '/closeticket': async (message, args) => {
        if (!message.channel.name.startsWith('ticket-')) {
            return message.reply('❌ هذا الأمر يستخدم فقط في قنوات التذاكر');
        }
        
        const embed = createEmbed('🔒 إغلاق التذكرة', 'هل تريد إغلاق هذه التذكرة؟', '#ff0000');
        
        const confirmButton = new ButtonBuilder()
            .setCustomId('confirm_close')
            .setLabel('تأكيد الإغلاق')
            .setStyle(ButtonStyle.Danger);
            
        const cancelButton = new ButtonBuilder()
            .setCustomId('cancel_close')
            .setLabel('إلغاء')
            .setStyle(ButtonStyle.Secondary);
            
        const row = new ActionRowBuilder().addComponents(confirmButton, cancelButton);
        
        message.reply({ embeds: [embed], components: [row] });
    },

    '/addtoticket': async (message, args) => {
        if (!message.channel.name.startsWith('ticket-')) {
            return message.reply('❌ هذا الأمر يستخدم فقط في قنوات التذاكر');
        }
        if (!hasPermission(message.member, PermissionsBitField.Flags.ManageChannels)) {
            return message.reply('❌ ليس لديك صلاحية إدارة القنوات');
        }
        
        const user = message.mentions.users.first();
        if (!user) return message.reply('❌ يجب ذكر المستخدم');
        
        await message.channel.permissionOverwrites.edit(user, {
            ViewChannel: true,
            SendMessages: true,
            ReadMessageHistory: true
        });
        
        const embed = createEmbed('✅ تم إضافة المستخدم', `تم إضافة ${user.tag} للتذكرة`, '#00ff00');
        message.reply({ embeds: [embed] });
    },

    '/removefromticket': async (message, args) => {
        if (!message.channel.name.startsWith('ticket-')) {
            return message.reply('❌ هذا الأمر يستخدم فقط في قنوات التذاكر');
        }
        if (!hasPermission(message.member, PermissionsBitField.Flags.ManageChannels)) {
            return message.reply('❌ ليس لديك صلاحية إدارة القنوات');
        }
        
        const user = message.mentions.users.first();
        if (!user) return message.reply('❌ يجب ذكر المستخدم');
        
        await message.channel.permissionOverwrites.edit(user, {
            ViewChannel: false
        });
        
        const embed = createEmbed('✅ تم إزالة المستخدم', `تم إزالة ${user.tag} من التذكرة`, '#ff6600');
        message.reply({ embeds: [embed] });
    },

    '/ticketinfo': async (message, args) => {
        if (!message.channel.name.startsWith('ticket-')) {
            return message.reply('❌ هذا الأمر يستخدم فقط في قنوات التذاكر');
        }
        
        const ticketId = message.channel.name.replace('ticket-', '');
        const ticketData = ticketChannels[message.channel.id];
        
        if (!ticketData) return message.reply('❌ لم يتم العثور على بيانات التذكرة');
        
        const embed = new EmbedBuilder()
            .setTitle(`📋 معلومات التذكرة #${ticketId}`)
            .addFields(
                { name: 'المستخدم', value: `<@${ticketData.userId}>`, inline: true },
                { name: 'تاريخ الإنشاء', value: moment(ticketData.createdAt).format('DD/MM/YYYY HH:mm'), inline: true },
                { name: 'الموضوع', value: ticketData.topic || 'غير محدد', inline: true }
            )
            .setColor('#0099ff')
            .setTimestamp();
            
        message.reply({ embeds: [embed] });
    },

    '/renameticket': async (message, args) => {
        if (!message.channel.name.startsWith('ticket-')) {
            return message.reply('❌ هذا الأمر يستخدم فقط في قنوات التذاكر');
        }
        if (!hasPermission(message.member, PermissionsBitField.Flags.ManageChannels)) {
            return message.reply('❌ ليس لديك صلاحية إدارة القنوات');
        }
        
        const newName = args.join('-');
        if (!newName) return message.reply('❌ يجب إدخال الاسم الجديد');
        
        await message.channel.setName(`ticket-${newName}`);
        const embed = createEmbed('✅ تم تغيير اسم التذكرة', `تم تغيير اسم التذكرة إلى: ticket-${newName}`, '#00ff00');
        message.reply({ embeds: [embed] });
    },

    '/ticketstats': async (message, args) => {
        if (!hasPermission(message.member, PermissionsBitField.Flags.ManageGuild)) {
            return message.reply('❌ ليس لديك صلاحية إدارة الخادم');
        }
        
        const activeTickets = message.guild.channels.cache.filter(c => c.name.startsWith('ticket-')).size;
        const totalTickets = Object.keys(ticketChannels).length;
        
        const embed = new EmbedBuilder()
            .setTitle('📊 إحصائيات التذاكر')
            .addFields(
                { name: 'التذاكر النشطة', value: activeTickets.toString(), inline: true },
                { name: 'إجمالي التذاكر', value: totalTickets.toString(), inline: true }
            )
            .setColor('#0099ff')
            .setTimestamp();
            
        message.reply({ embeds: [embed] });
    },

    '/setticketcategory': async (message, args) => {
        if (!hasPermission(message.member, PermissionsBitField.Flags.Administrator)) {
            return message.reply('❌ ليس لديك صلاحية إدارية');
        }
        
        const categoryName = args.join(' ');
        if (!categoryName) return message.reply('❌ يجب إدخال اسم الكاتيجوري');
        
        const category = message.guild.channels.cache.find(c => c.name === categoryName && c.type === ChannelType.GuildCategory);
        if (!category) return message.reply('❌ لم يتم العثور على الكاتيجوري');
        
        if (!serverData[message.guild.id]) serverData[message.guild.id] = {};
        serverData[message.guild.id].ticketCategory = category.id;
        saveData();
        
        const embed = createEmbed('✅ تم تعيين كاتيجوري التذاكر', `تم تعيين ${categoryName} كاتيجوري للتذاكر`, '#00ff00');
        message.reply({ embeds: [embed] });
    },

    '/ticketlogs': async (message, args) => {
        if (!hasPermission(message.member, PermissionsBitField.Flags.ManageGuild)) {
            return message.reply('❌ ليس لديك صلاحية إدارة الخادم');
        }
        
        const channel = message.mentions.channels.first();
        if (!channel) return message.reply('❌ يجب ذكر القناة');
        
        if (!serverData[message.guild.id]) serverData[message.guild.id] = {};
        serverData[message.guild.id].ticketLogsChannel = channel.id;
        saveData();
        
        const embed = createEmbed('✅ تم تعيين قناة سجلات التذاكر', `تم تعيين ${channel} كقناة لسجلات التذاكر`, '#00ff00');
        message.reply({ embeds: [embed] });
    },

    // أوامر الرد التلقائي (36-45)
    '/addautoreply': async (message, args) => {
        if (!hasPermission(message.member, PermissionsBitField.Flags.ManageMessages)) {
            return message.reply('❌ ليس لديك صلاحية إدارة الرسائل');
        }
        
        const trigger = args[0];
        const response = args.slice(1).join(' ');
        
        if (!trigger || !response) return message.reply('❌ الاستخدام: /addautoreply الكلمة_المحفزة الرد');
        
        if (!autoReplies[message.guild.id]) autoReplies[message.guild.id] = {};
        autoReplies[message.guild.id][trigger.toLowerCase()] = response;
        saveData();
        
        const embed = createEmbed('✅ تم إضافة رد تلقائي', `الكلمة المحفزة: ${trigger}\nالرد: ${response}`, '#00ff00');
        message.reply({ embeds: [embed] });
    },

    '/removeautoreply': async (message, args) => {
        if (!hasPermission(message.member, PermissionsBitField.Flags.ManageMessages)) {
            return message.reply('❌ ليس لديك صلاحية إدارة الرسائل');
        }
        
        const trigger = args[0];
        if (!trigger) return message.reply('❌ يجب إدخال الكلمة المحفزة');
        
        if (autoReplies[message.guild.id] && autoReplies[message.guild.id][trigger.toLowerCase()]) {
            delete autoReplies[message.guild.id][trigger.toLowerCase()];
            saveData();
            const embed = createEmbed('✅ تم حذف الرد التلقائي', `تم حذف الرد التلقائي للكلمة: ${trigger}`, '#ff6600');
            message.reply({ embeds: [embed] });
        } else {
            message.reply('❌ لم يتم العثور على رد تلقائي لهذه الكلمة');
        }
    },

    '/listautorepies': async (message, args) => {
        if (!autoReplies[message.guild.id] || Object.keys(autoReplies[message.guild.id]).length === 0) {
            return message.reply('❌ لا توجد ردود تلقائية في هذا الخادم');
        }
        
        let description = '';
        Object.entries(autoReplies[message.guild.id]).forEach(([trigger, response]) => {
            description += `**${trigger}** → ${response.substring(0, 50)}${response.length > 50 ? '...' : ''}\n`;
        });
        
        const embed = createEmbed('📋 قائمة الردود التلقائية', description, '#0099ff');
        message.reply({ embeds: [embed] });
    },

    '/editautoreply': async (message, args) => {
        if (!hasPermission(message.member, PermissionsBitField.Flags.ManageMessages)) {
            return message.reply('❌ ليس لديك صلاحية إدارة الرسائل');
        }
        
        const trigger = args[0];
        const newResponse = args.slice(1).join(' ');
        
        if (!trigger || !newResponse) return message.reply('❌ الاستخدام: /editautoreply الكلمة_المحفزة الرد_الجديد');
        
        if (!autoReplies[message.guild.id] || !autoReplies[message.guild.id][trigger.toLowerCase()]) {
            return message.reply('❌ لم يتم العثور على رد تلقائي لهذه الكلمة');
        }
        
        autoReplies[message.guild.id][trigger.toLowerCase()] = newResponse;
        saveData();
        
        const embed = createEmbed('✅ تم تعديل الرد التلقائي', `الكلمة المحفزة: ${trigger}\nالرد الجديد: ${newResponse}`, '#0099ff');
        message.reply({ embeds: [embed] });
    },

    '/toggleautoreply': async (message, args) => {
        if (!hasPermission(message.member, PermissionsBitField.Flags.ManageGuild)) {
            return message.reply('❌ ليس لديك صلاحية إدارة الخادم');
        }
        
        if (!serverData[message.guild.id]) serverData[message.guild.id] = {};
        serverData[message.guild.id].autoReplyEnabled = !serverData[message.guild.id].autoReplyEnabled;
        saveData();
        
        const status = serverData[message.guild.id].autoReplyEnabled ? 'مفعل' : 'معطل';
        const embed = createEmbed('🔄 تم تغيير حالة الرد التلقائي', `الرد التلقائي الآن: ${status}`, '#0099ff');
        message.reply({ embeds: [embed] });
    },

    // أوامر عضوية (46-70)
    '/avatar': async (message, args) => {
        const user = message.mentions.users.first() || message.author;
        const embed = new EmbedBuilder()
            .setTitle(`صورة ${user.tag}`)
            .setImage(user.displayAvatarURL({ size: 512, dynamic: true }))
            .setColor('#0099ff')
            .setTimestamp();
            
        message.reply({ embeds: [embed] });
    },

    '/ping': async (message, args) => {
        const embed = createEmbed('🏓 البينق', `البينق: ${client.ws.ping}ms`, '#00ff00');
        message.reply({ embeds: [embed] });
    },

    '/help': async (message, args) => {
        const embed = new EmbedBuilder()
            .setTitle('📋 قائمة الأوامر')
            .setDescription('قائمة بجميع أوامر البوت المتاحة')
            .addFields(
                { name: '👑 أوامر الإدارة', value: '/ban, /unban, /kick, /mute, /unmute, /warn, /clear, /lock, /unlock, /role', inline: false },
                { name: '📢 أوامر البرودكاست', value: '/broadcast, /dmbroadcast, /announce, /embedbroadcast, /rolebroadcast', inline: false },
                { name: '🎫 أوامر التذاكر', value: '/ticket, /closeticket, /addtoticket, /removefromticket, /ticketinfo', inline: false },
                { name: '🤖 أوامر الرد التلقائي', value: '/addautoreply, /removeautoreply, /listautorepies, /editautoreply', inline: false },
                { name: '👤 أوامر عضوية', value: '/avatar, /ping, /userinfo, /serverinfo, /say, /embed', inline: false }
            )
            .setColor('#0099ff')
            .setTimestamp();
            
        message.reply({ embeds: [embed] });
    },

    '/say': async (message, args) => {
        const text = args.join(' ');
        if (!text) return message.reply('❌ يجب إدخال النص');
        
        message.delete();
        message.channel.send(text);
    },

    '/embed': async (message, args) => {
        if (!hasPermission(message.member, PermissionsBitField.Flags.ManageMessages)) {
            return message.reply('❌ ليس لديك صلاحية إدارة الرسائل');
        }
        
        const title = args.slice(0, args.indexOf('|')).join(' ');
        const description = args.slice(args.indexOf('|') + 1).join(' ');
        
        if (!title || !description) return message.reply('❌ الاستخدام: /embed العنوان | الوصف');
        
        const embed = new EmbedBuilder()
            .setTitle(title)
            .setDescription(description)
            .setColor('#0099ff')
            .setTimestamp();
            
        message.delete();
        message.channel.send({ embeds: [embed] });
    },

    // المزيد من الأوامر العضوية والإدارية (71-88)
    '/membercount': async (message, args) => {
        const embed = createEmbed('👥 عدد الأعضاء', `عدد أعضاء الخادم: ${message.guild.memberCount}`, '#0099ff');
        message.reply({ embeds: [embed] });
    },

    '/channelinfo': async (message, args) => {
        const channel = message.mentions.channels.first() || message.channel;
        const embed = new EmbedBuilder()
            .setTitle(`معلومات القناة: #${channel.name}`)
            .addFields(
                { name: 'النوع', value: channel.type.toString(), inline: true },
                { name: 'الموضوع', value: channel.topic || 'لا يوجد', inline: true },
                { name: 'تاريخ الإنشاء', value: moment(channel.createdAt).format('DD/MM/YYYY'), inline: true },
                { name: 'الموقع', value: channel.position.toString(), inline: true },
                { name: 'السلومود', value: `${channel.rateLimitPerUser} ثانية`, inline: true }
            )
            .setColor('#0099ff')
            .setTimestamp();
            
        message.reply({ embeds: [embed] });
    },

    '/roleinfo': async (message, args) => {
        const roleName = args.join(' ');
        if (!roleName) return message.reply('❌ يجب إدخال اسم الرول');
        
        const role = message.guild.roles.cache.find(r => r.name === roleName);
        if (!role) return message.reply('❌ لم يتم العثور على الرول');
        
        const embed = new EmbedBuilder()
            .setTitle(`معلومات الرول: ${role.name}`)
            .addFields(
                { name: 'اللون', value: role.hexColor, inline: true },
                { name: 'عدد الأعضاء', value: role.members.size.toString(), inline: true },
                { name: 'تاريخ الإنشاء', value: moment(role.createdAt).format('DD/MM/YYYY'), inline: true },
                { name: 'الموقع', value: role.position.toString(), inline: true },
                { name: 'منفصل', value: role.hoist ? 'نعم' : 'لا', inline: true },
                { name: 'قابل للذكر', value: role.mentionable ? 'نعم' : 'لا', inline: true }
            )
            .setColor(role.hexColor)
            .setTimestamp();
            
        message.reply({ embeds: [embed] });
    },

    '/uptime': async (message, args) => {
        const uptime = process.uptime();
        const days = Math.floor(uptime / 86400);
        const hours = Math.floor(uptime / 3600) % 24;
        const minutes = Math.floor(uptime / 60) % 60;
        const seconds = Math.floor(uptime % 60);
        
        const embed = createEmbed('⏱️ مدة تشغيل البوت', `${days} أيام، ${hours} ساعات، ${minutes} دقائق، ${seconds} ثانية`, '#00ff00');
        message.reply({ embeds: [embed] });
    },

    '/remindme': async (message, args) => {
        const time = args[0];
        const reminder = args.slice(1).join(' ');
        
        if (!time || !reminder) return message.reply('❌ الاستخدام: /remindme الوقت التذكير');
        
        const duration = parseDuration(time);
        if (!duration) return message.reply('❌ صيغة الوقت غير صحيحة');
        
        setTimeout(async () => {
            const embed = createEmbed('⏰ تذكير', `${message.author}, تذكيرك: ${reminder}`, '#ffdd00');
            try {
                await message.author.send({ embeds: [embed] });
            } catch {
                message.channel.send(`${message.author} ${embed.data.description}`);
            }
        }, duration);
        
        const embed = createEmbed('✅ تم تعيين التذكير', `سيتم تذكيرك بعد ${time}`, '#00ff00');
        message.reply({ embeds: [embed] });
    },

    '/poll': async (message, args) => {
        const question = args.join(' ');
        if (!question) return message.reply('❌ يجب إدخال السؤال');
        
        const embed = createEmbed('📊 استطلاع رأي', question, '#0099ff');
        const pollMessage = await message.channel.send({ embeds: [embed] });
        
        await pollMessage.react('✅');
        await pollMessage.react('❌');
        
        message.delete();
    },

    '/weather': async (message, args) => {
        const city = args.join(' ');
        if (!city) return message.reply('❌ يجب إدخال اسم المدينة');
        
        // هذا مثال بسيط - يحتاج API حقيقي للطقس
        const embed = createEmbed('🌤️ حالة الطقس', `الطقس في ${city}: مشمس، 25°C`, '#ffdd00');
        message.reply({ embeds: [embed] });
    },

    '/translate': async (message, args) => {
        const text = args.join(' ');
        if (!text) return message.reply('❌ يجب إدخال النص للترجمة');
        
        // هذا مثال بسيط - يحتاج API حقيقي للترجمة
        const embed = createEmbed('🔤 الترجمة', `النص الأصلي: ${text}\nالترجمة: [محتاج API للترجمة]`, '#0099ff');
        message.reply({ embeds: [embed] });
    },

    '/botinfo': async (message, args) => {
        const embed = new EmbedBuilder()
            .setTitle('🤖 معلومات البوت')
            .addFields(
                { name: 'الاسم', value: client.user.tag, inline: true },
                { name: 'الخوادم', value: client.guilds.cache.size.toString(), inline: true },
                { name: 'المستخدمين', value: client.users.cache.size.toString(), inline: true },
                { name: 'الإصدار', value: 'v2.0.0', inline: true },
                { name: 'البينق', value: `${client.ws.ping}ms`, inline: true },
                { name: 'وقت التشغيل', value: formatUptime(process.uptime()), inline: true }
            )
            .setThumbnail(client.user.displayAvatarURL())
            .setColor('#0099ff')
            .setTimestamp();
            
        message.reply({ embeds: [embed] });
    }
};

// دوال مساعدة
function parseDuration(duration) {
    const units = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
    const match = duration.match(/^(\d+)([smhd])$/);
    return match ? parseInt(match[1]) * units[match[2]] : null;
}

function formatUptime(seconds) {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor(seconds / 3600) % 24;
    const minutes = Math.floor(seconds / 60) % 60;
    return `${days}d ${hours}h ${minutes}m`;
}

function logModeration(guildId, action, userId, moderatorId, reason) {
    if (!moderationLogs[guildId]) moderationLogs[guildId] = [];
    moderationLogs[guildId].push({
        action,
        userId,
        moderatorId,
        reason,
        timestamp: new Date().toISOString()
    });
    saveData();
}

// أحداث البوت
client.once('ready', () => {
    console.log(`✅ تم تسجيل دخول البوت: ${client.user.tag}`);
    console.log(`🔗 متصل في ${client.guilds.cache.size} خادم`);
    console.log(`👥 يخدم ${client.users.cache.size} مستخدم`);
    
    loadData();
    
    // تعيين حالة البوت مع الرمز الأخضر
    client.user.setStatus('online');
    client.user.setActivity('أوامر البوت | /help', { type: ActivityType.Watching });
    
    // حفظ البيانات كل 5 دقائق
    setInterval(() => {
        saveData();
    }, 300000);
});

// معالج الرسائل
client.on('messageCreate', async (message) => {
    if (message.author.bot) return;
    if (!message.guild) return;
    
    const content = message.content.trim().toLowerCase();
    
    // التحقق من الأوامر
    for (const [command, handler] of Object.entries(commands)) {
        if (content.startsWith(command.toLowerCase())) {
            const args = message.content.slice(command.length).trim().split(/ +/);
            try {
                await handler(message, args);
            } catch (error) {
                console.error(`خطأ في تنفيذ الأمر ${command}:`, error);
                message.reply('❌ حدث خطأ أثناء تنفيذ الأمر');
            }
            return;
        }
    }
    
    // التحقق من الردود التلقائية
    if (serverData[message.guild.id] && serverData[message.guild.id].autoReplyEnabled !== false) {
        if (autoReplies[message.guild.id]) {
            for (const [trigger, response] of Object.entries(autoReplies[message.guild.id])) {
                if (content.includes(trigger)) {
                    message.reply(response);
                    break;
                }
            }
        }
    }
});

// معالج الأزرار والتفاعلات
client.on('interactionCreate', async (interaction) => {
    if (!interaction.isButton() && !interaction.isModalSubmit()) return;
    
    if (interaction.customId === 'create_ticket') {
        const modal = new ModalBuilder()
            .setCustomId('ticket_modal')
            .setTitle('إنشاء تذكرة جديدة');
            
        const topicInput = new TextInputBuilder()
            .setCustomId('ticket_topic')
            .setLabel('موضوع التذكرة')
            .setStyle(TextInputStyle.Short)
            .setMaxLength(100)
            .setRequired(true);
            
        const descriptionInput = new TextInputBuilder()
            .setCustomId('ticket_description')
            .setLabel('وصف المشكلة')
            .setStyle(TextInputStyle.Paragraph)
            .setMaxLength(1000)
            .setRequired(true);
            
        const firstRow = new ActionRowBuilder().addComponents(topicInput);
        const secondRow = new ActionRowBuilder().addComponents(descriptionInput);
        
        modal.addComponents(firstRow, secondRow);
        await interaction.showModal(modal);
    }
    
    if (interaction.customId === 'ticket_modal') {
        const topic = interaction.fields.getTextInputValue('ticket_topic');
        const description = interaction.fields.getTextInputValue('ticket_description');
        
        const ticketId = Math.floor(Math.random() * 10000);
        const channelName = `ticket-${ticketId}`;
        
        try {
            const ticketChannel = await interaction.guild.channels.create({
                name: channelName,
                type: ChannelType.GuildText,
                parent: serverData[interaction.guild.id]?.ticketCategory || null,
                permissionOverwrites: [
                    {
                        id: interaction.guild.roles.everyone,
                        deny: [PermissionsBitField.Flags.ViewChannel]
                    },
                    {
                        id: interaction.user.id,
                        allow: [
                            PermissionsBitField.Flags.ViewChannel,
                            PermissionsBitField.Flags.SendMessages,
                            PermissionsBitField.Flags.ReadMessageHistory
                        ]
                    },
                    {
                        id: client.user.id,
                        allow: [
                            PermissionsBitField.Flags.ViewChannel,
                            PermissionsBitField.Flags.SendMessages,
                            PermissionsBitField.Flags.ReadMessageHistory
                        ]
                    }
                ]
            });
            
            ticketChannels[ticketChannel.id] = {
                userId: interaction.user.id,
                topic: topic,
                createdAt: new Date().toISOString()
            };
            saveData();
            
            const embed = createEmbed('🎫 تذكرة جديدة', `**الموضوع:** ${topic}\n**الوصف:** ${description}\n**المستخدم:** ${interaction.user}`, '#0099ff');
            
            const closeButton = new ButtonBuilder()
                .setCustomId('close_ticket')
                .setLabel('إغلاق التذكرة')
                .setEmoji('🔒')
                .setStyle(ButtonStyle.Danger);
                
            const row = new ActionRowBuilder().addComponents(closeButton);
            
            await ticketChannel.send({ embeds: [embed], components: [row] });
            
            await interaction.reply({ content: `✅ تم إنشاء تذكرتك: ${ticketChannel}`, ephemeral: true });
        } catch (error) {
            console.error('خطأ في إنشاء التذكرة:', error);
            await interaction.reply({ content: '❌ حدث خطأ أثناء إنشاء التذكرة', ephemeral: true });
        }
    }
    
    if (interaction.customId === 'confirm_close') {
        if (interaction.channel.name.startsWith('ticket-')) {
            delete ticketChannels[interaction.channel.id];
            saveData();
            
            await interaction.reply('🔒 سيتم إغلاق التذكرة خلال 5 ثوانٍ...');
            setTimeout(() => {
                interaction.channel.delete();
            }, 5000);
        }
    }
    
    if (interaction.customId === 'cancel_close') {
        await interaction.reply('❌ تم إلغاء إغلاق التذكرة');
    }
});

// معالج انضمام العضو الجديد
client.on('guildMemberAdd', (member) => {
    const welcomeChannel = member.guild.systemChannel;
    if (welcomeChannel) {
        const embed = createEmbed('👋 مرحباً بك', `مرحباً ${member}! أهلاً بك في **${member.guild.name}**`, '#00ff00');
        welcomeChannel.send({ embeds: [embed] });
    }
});

// معالج مغادرة العضو
client.on('guildMemberRemove', (member) => {
    const logChannel = member.guild.systemChannel;
    if (logChannel) {
        const embed = createEmbed('👋 وداعاً', `لقد غادر ${member.user.tag} الخادم`, '#ff6600');
        logChannel.send({ embeds: [embed] });
    }
});

// معالج الأخطاء
client.on('error', (error) => {
    console.error('خطأ في البوت:', error);
});

process.on('unhandledRejection', (error) => {
    console.error('خطأ غير معالج:', error);
});

// تحميل ملف التكوين
let config;
try {
    config = require('./config');
} catch (error) {
    console.error('❌ لم يتم العثور على ملف config.js');
    process.exit(1);
}

// تسجيل دخول البوت
const token = config.DISCORD_BOT_TOKEN;
if (!token || token === 'ضع_توكن_البوت_هنا') {
    console.error('❌ لم يتم تعيين توكن البوت في ملف config.js');
    console.log('يرجى فتح ملف config.js ووضع توكن البوت الخاص بك');
    process.exit(1);
}

client.login(token).then(() => {
    console.log('🔐 تم تسجيل الدخول بنجاح!');
}).catch((error) => {
    console.error('فشل في تسجيل الدخول:', error);
    if (error.code === 'TokenInvalid') {
        console.log('❌ التوكن غير صحيح. يرجى التحقق من التوكن في ملف config.js');
    }
    process.exit(1);
});
