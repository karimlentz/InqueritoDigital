        function switchView(viewId) {
            ['view-mural', 'view-archive', 'view-folder'].forEach(id => {
                document.getElementById(id).classList.toggle('hidden-view', id !== viewId);
            });
            if (viewId === 'view-archive') carregarInvestigacoes();
            if (viewId === 'view-mural') carregarMural();
        }

        function switchTab(tabId, btnElement) {
            document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden-view'));
            document.getElementById(tabId).classList.remove('hidden-view');
            document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
            btnElement.classList.add('active');
        }

        function fecharModal(id) {
            document.getElementById(id).classList.add('hidden-view');
        }

        async function abrirModalCadastros(aba) {
            document.getElementById('modal-cadastros').classList.remove('hidden-view');
            alternarAbaCrud(aba);
            await Promise.all([carregarSuspeitos(), carregarEvidencias()]);
        }

        function alternarAbaCrud(aba) {
            const isSusp = aba === 'suspeitos';
            document.getElementById('painel-crud-suspeitos').classList.toggle('hidden-view', !isSusp);
            document.getElementById('painel-crud-evidencias').classList.toggle('hidden-view', isSusp);
            document.getElementById('tab-crud-susp').className = isSusp ? 'px-3 py-1.5 rounded font-bold bg-yellow-600 text-white' : 'px-3 py-1.5 rounded font-bold bg-gray-700 text-gray-200';
            document.getElementById('tab-crud-evid').className = !isSusp ? 'px-3 py-1.5 rounded font-bold bg-yellow-600 text-white' : 'px-3 py-1.5 rounded font-bold bg-gray-700 text-gray-200';
        }
