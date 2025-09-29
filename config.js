// ملف التكوين للبوت
module.exports = {
    // ضع توكن البوت هنا
    DISCORD_BOT_TOKEN: 'YOUR_DISCORD_BOT_TOKEN',

    // بادئة الأوامر
    PREFIX: '/',

    // معلومات البوت
    BOT_NAME: 'Advanced Discord Bot',
    VERSION: '2.0.0',

    // إعدادات أخرى
    AUTO_SAVE_INTERVAL: 300000, // 5 دقائق

    // ألوان الـ Embeds
    COLORS: {
        SUCCESS: '#00ff00',
        ERROR: '#ff0000',
        WARNING: '#ffaa00',
        INFO: '#0099ff',
        PRIMARY: '#0099ff'
    },

    // إعدادات التذاكر
    TICKET_SETTINGS: {
        CATEGORY_NAME: 'التذاكر',
        LOG_CHANNEL: null // سيتم تعيينه لاحقاً
    },

    // إعدادات الإشراف
    MODERATION: {
        LOG_ACTIONS: true,
        AUTO_ROLE: null, // رول تلقائي للأعضاء الجدد
        WELCOME_CHANNEL: null
    }
};
