const express = require('express');
const path = require('path');
const semearBanco = require('./database/seed');
const sessao = require('./config/session');
const authRoutes = require('./routes/auth.routes');
const suspeitosRoutes = require('./routes/suspeitos.routes');
const evidenciasRoutes = require('./routes/evidencias.routes');
const investigacoesRoutes = require('./routes/investigacoes.routes');
const muralRoutes = require('./routes/mural.routes');
const auditoriaRoutes = require('./routes/auditoria.routes');

const app = express();

semearBanco();

app.use(express.json());
app.use(sessao);
app.use(express.static(path.join(__dirname, '..', 'public')));

app.use(authRoutes);
app.use(suspeitosRoutes);
app.use(evidenciasRoutes);
app.use(investigacoesRoutes);
app.use(muralRoutes);
app.use(auditoriaRoutes);

module.exports = app;
