function exigirSessao(req, res, next) {
    if (!req.session || !req.session.investigador) {
        return res.status(401).json({ codigo: 'IE_SessaoExpirada', mensagem: 'Sessão não autentica ou expirada.' });
    }
    next();
}

module.exports = { exigirSessao };
