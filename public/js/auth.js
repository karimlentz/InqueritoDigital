        function alternarTelaAuth(tela) {
            document.getElementById('login-banner').classList.remove('visivel');
            document.getElementById('register-banner').classList.remove('visivel');
            document.getElementById('auth-login-panel').classList.toggle('hidden-view', tela === 'cadastro');
            document.getElementById('auth-register-panel').classList.toggle('hidden-view', tela !== 'cadastro');
        }

        function mostrarBannerAuth(bannerId, tipo, codigo, msg) {
            const b = document.getElementById(bannerId);
            b.innerHTML = `<span>${msg}</span><span class="cod">${codigo}</span>`;
            b.className = 'auth-banner visivel ' + (tipo === 'IS' ? 'is_ok' : 'ie_erro');
        }

        async function cadastrarInvestigador(e) {
            e.preventDefault();
            try {
                const res = await fetch('/api/auth/register', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        nome: document.getElementById('reg-nome').value,
                        unidade: document.getElementById('reg-unidade').value,
                        matricula: document.getElementById('reg-matricula').value,
                        email: document.getElementById('reg-email').value,
                        senha: document.getElementById('reg-senha').value
                    })
                });
                const data = await res.json();
                if (!res.ok) return mostrarBannerAuth('register-banner', 'IE', data.codigo, data.mensagem);

                const emailSalvo = document.getElementById('reg-email').value;
                document.getElementById('form-investigador').reset();
                alternarTelaAuth('login');
                document.getElementById('login-email').value = emailSalvo;
                mostrarBannerAuth('login-banner', 'IS', data.codigo, data.mensagem);
            } catch (err) {}
        }

        async function realizarLogin(e) {
            e.preventDefault();
            try {
                const res = await fetch('/api/auth/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        credencial: document.getElementById('login-email').value,
                        senha: document.getElementById('login-password').value
                    })
                });
                const data = await res.json();
                if (!res.ok) return mostrarBannerAuth('login-banner', 'IE', data.codigo, data.mensagem);

                await iniciarSessaoNoFront();
                showMessage(`${data.mensagem} Bem-vindo(a), ${data.usuario.nome}.`, data.codigo);
            } catch (err) {}
        }

        async function fazerLogout() {
            await api('/api/auth/logout', { method: 'POST' });
            location.reload();
        }

        async function iniciarSessaoNoFront() {
            const me = await api('/api/auth/me');
            usuarioAtual = me.usuario;
            listaInvestigadores = me.investigadores;

            document.getElementById('hud-user').innerText = `${usuarioAtual.nome} (${usuarioAtual.unidade})`;
            document.getElementById('top-hud').classList.remove('hidden-view');
            const overlay = document.getElementById('login-overlay');
            overlay.style.opacity = '0';
            setTimeout(() => { overlay.style.display = 'none'; }, 350);

            await Promise.all([carregarSuspeitos(), carregarEvidencias(), carregarInvestigacoes(), carregarMural()]);
        }
