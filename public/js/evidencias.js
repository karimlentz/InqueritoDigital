        async function carregarEvidencias() {
            const busca = document.getElementById('filtro-evid-busca')?.value || '';
            const status = document.getElementById('filtro-evid-status')?.value || '';
            listaEvidencias = await api(`/api/evidencias?busca=${encodeURIComponent(busca)}&status=${encodeURIComponent(status)}`);

            const container = document.getElementById('lista-crud-evidencias');
            if (!container) return;
            if (listaEvidencias.length === 0) {
                container.innerHTML = '<p class="text-sm text-gray-500 italic">Nenhuma evidência encontrada.</p>';
                return;
            }
            container.innerHTML = listaEvidencias.map(ev => `
                <div class="border rounded p-3 flex justify-between items-center bg-white">
                    <div>
                        <div class="font-bold text-gray-800">
                            <span class="font-mono text-blue-700">${ev.Protocolo}</span> — ${ev.Tipo}
                            <span class="ml-2 text-xs px-2 py-0.5 rounded ${ev.Status === 'ATIVO' ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-200 text-gray-700'}">${ev.Status}</span>
                        </div>
                        <div class="text-xs text-gray-700 mt-0.5">${ev.Descricao}</div>
                        <div class="text-xs text-gray-500 mt-0.5">Local: ${ev.LocalColeta} | Data: ${ev.DataColeta} | Vínculos: ${ev.TotalVinculos}</div>
                    </div>
                    <div class="flex gap-1.5">
                        <button onclick="enviarEntidadeParaMural('EVIDENCIA', ${ev.Id})" class="btn-action btn-mural text-xs"><i class="fa-solid fa-thumbtack"></i> Pro Mural</button>
                        <button onclick="editarEvidenciaForm(${ev.Id})" class="btn-action btn-edit text-xs"><i class="fa-solid fa-pen"></i></button>
                        ${ev.TotalVinculos > 0 && ev.Status === 'ATIVO'
                            ? `<button onclick="inativarEvidenciaAPI(${ev.Id})" class="btn-action bg-amber-600 text-white text-xs">Inativar</button>`
                            : ev.TotalVinculos === 0
                                ? `<button onclick="excluirEvidenciaAPI(${ev.Id})" class="btn-action btn-delete text-xs"><i class="fa-solid fa-trash"></i></button>`
                                : ''}
                    </div>
                </div>
            `).join('');
        }

        function editarEvidenciaForm(id) {
            const ev = listaEvidencias.find(x => x.Id === id);
            if (!ev) return;
            document.getElementById('evid-id').value = ev.Id;
            document.getElementById('evid-protocolo').value = ev.Protocolo;
            document.getElementById('evid-tipo').value = ev.Tipo;
            document.getElementById('evid-local').value = ev.LocalColeta;
            document.getElementById('evid-data').value = ev.DataColeta;
            document.getElementById('evid-descricao').value = ev.Descricao;
        }

        function limparFormEvidencia() {
            document.getElementById('form-evidencia').reset();
            document.getElementById('evid-id').value = '';
        }

        async function salvarEvidenciaAPI(e) {
            e.preventDefault();
            const id = document.getElementById('evid-id').value;
            const payload = {
                protocolo: document.getElementById('evid-protocolo').value,
                tipo: document.getElementById('evid-tipo').value,
                localColeta: document.getElementById('evid-local').value,
                dataColeta: document.getElementById('evid-data').value,
                descricao: document.getElementById('evid-descricao').value
            };
            const res = await api(id ? `/api/evidencias/${id}` : '/api/evidencias', {
                method: id ? 'PUT' : 'POST',
                body: JSON.stringify(payload)
            });
            showMessage(res.mensagem, res.codigo);
            limparFormEvidencia();
            await carregarEvidencias();
            if (dossieAtual) abrirPastaDossie(dossieAtual.Id);
        }

        async function inativarEvidenciaAPI(id) {
            if (!confirm('Deseja inativar esta evidência?')) return;
            const res = await api(`/api/evidencias/${id}/inativar`, { method: 'PATCH' });
            showMessage(res.mensagem, res.codigo);
            await carregarEvidencias();
        }

        async function excluirEvidenciaAPI(id) {
            if (!confirm('Confirmar exclusão física permanente desta evidência?')) return;
            const res = await api(`/api/evidencias/${id}`, { method: 'DELETE' });
            showMessage(res.mensagem, res.codigo);
            await carregarEvidencias();
        }
