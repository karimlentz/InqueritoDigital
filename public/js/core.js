        let usuarioAtual = null;
        let listaInvestigadores = [];
        let listaSuspeitos = [];
        let listaEvidencias = [];
        let casesData = [];
        let dossieAtual = null;
        const maxCapacity = 50;

        async function api(url, options = {}) {
            const res = await fetch(url, {
                headers: { 'Content-Type': 'application/json' },
                ...options
            });
            const data = await res.json().catch(() => ({}));
            if (res.status === 401 && !url.includes('/api/auth/login')) {
                document.getElementById('login-overlay').style.display = 'flex';
                document.getElementById('login-overlay').style.opacity = '1';
                document.getElementById('top-hud').classList.add('hidden-view');
                throw new Error(data.mensagem || 'Sessão expirada');
            }
            if (!res.ok) {
                showMessage(data.mensagem || 'Erro na operação', data.codigo || 'IE_Erro', true);
                throw new Error(data.mensagem);
            }
            return data;
        }

        function showMessage(text, codigo = 'IS_OK', isErro = false) {
            const msgBox = document.getElementById('msg-box');
            const icon = document.getElementById('msg-icon');
            document.getElementById('msg-code').innerText = codigo;
            document.getElementById('msg-text').innerText = text;
            msgBox.classList.toggle('erro', isErro);
            icon.className = isErro ? 'fa-solid fa-triangle-exclamation text-xl text-red-400' : 'fa-solid fa-circle-check text-xl text-emerald-400';
            msgBox.classList.add('show');
            setTimeout(() => msgBox.classList.remove('show'), 3500);
        }

        function formatarCPF(cpf) {
            const d = String(cpf || '').replace(/\D/g, '');
            if (d.length !== 11) return cpf;
            return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
        }

        function mascaraCPF(input) {
            let v = input.value.replace(/\D/g, '').slice(0, 11);
            v = v.replace(/(\d{3})(\d)/, '$1.$2');
            v = v.replace(/(\d{3})(\d)/, '$1.$2');
            v = v.replace(/(\d{3})(\d{1,2})$/, '$1-$2');
            input.value = v;
        }
