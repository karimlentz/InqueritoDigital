const session = require('express-session');

module.exports = session({
    secret: 'inquerito-digital-segredo-2026',
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
        maxAge: 30 * 60 * 1000,
        httpOnly: true
    }
});
