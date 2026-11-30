        async function carregarSuspeitos() {
            const busca = document.getElementById('filtro-susp-busca')?.value || '';
            const status = document.getElementById('filtro-susp-status')?.value || '';
            listaSuspeitos = await api(`/api/suspeitos?busca=${encodeURIComponent(busca)}&status=${encodeURIComponent(status)}`);

            const container = document.getElementById('lista-crud-suspeitos');
            if (!container) return;
            if (listaSuspeitos.length === 0) {
                container.innerHTML = '<p class="text-sm text-gray-500 italic">Nenhum suspeito encontrado.</p>';
                return;
            }
            container.innerHTML = listaSuspeitos.map(s => `
                <div class="border rounded p-3 flex justify-between items-center bg-white">
                    <div>
                        <div class="font-bold text-gray-800">
                            ${s.Nome} ${s.Apelido ? `<span class="text-xs text-gray-500">("${s.Apelido}")</span>` : ''}
                            <span class="ml-2 text-xs px-2 py-0.5 rounded ${s.Status === 'ATIVO' ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-200 text-gray-700'}">${s.Status}</span>
                        </div>
                        <div class="text-xs text-gray-600 font-mono mt-0.5">CPF: ${formatarCPF(s.Cpf)} ${s.Telefone ? `| Tel: ${s.Telefone}` : ''} | Vínculos: ${s.TotalVinculos}</div>
                        ${s.Descricao ? `<div class="text-xs text-gray-500 mt-0.5">${s.Descricao}</div>` : ''}
                    </div>
                    <div class="flex gap-1.5">
                        <button onclick="enviarEntidadeParaMural('SUSPEITO', ${s.Id})" class="btn-action btn-mural text-xs"><i class="fa-solid fa-thumbtack"></i> Pro Mural</button>
                        <button onclick="editarSuspeitoForm(${s.Id})" class="btn-action btn-edit text-xs"><i class="fa-solid fa-pen"></i></button>
                        ${s.TotalVinculos > 0 && s.Status === 'ATIVO'
                            ? `<button onclick="inativarSuspeitoAPI(${s.Id})" class="btn-action bg-amber-600 text-white text-xs">Inativar</button>`
                            : s.TotalVinculos === 0
                                ? `<button onclick="excluirSuspeitoAPI(${s.Id})" class="btn-action btn-delete text-xs"><i class="fa-solid fa-trash"></i></button>`
                                : ''}
                    </div>
                </div>
            `).join('');
        }

        function editarSuspeitoForm(id) {
            const s = listaSuspeitos.find(x => x.Id === id);
            if (!s) return;
            document.getElementById('susp-id').value = s.Id;
            document.getElementById('susp-nome').value = s.Nome;
            document.getElementById('susp-cpf').value = formatarCPF(s.Cpf);
            document.getElementById('susp-apelido').value = s.Apelido || '';
            document.getElementById('susp-telefone').value = s.Telefone || '';
            document.getElementById('susp-descricao').value = s.Descricao || '';
        }

        function limparFormSuspeito() {
            document.getElementById('form-suspeito').reset();
            document.getElementById('susp-id').value = '';
        }

        async function salvarSuspeitoAPI(e) {
            e.preventDefault();
            const id = document.getElementById('susp-id').value;
            const payload = {
                nome: document.getElementById('susp-nome').value,
                cpf: document.getElementById('susp-cpf').value,
                apelido: document.getElementById('susp-apelido').value,
                telefone: document.getElementById('susp-telefone').value,
                descricao: document.getElementById('susp-descricao').value
            };
            const res = await api(id ? `/api/suspeitos/${id}` : '/api/suspeitos', {
                method: id ? 'PUT' : 'POST',
                body: JSON.stringify(payload)
            });
            showMessage(res.mensagem, res.codigo);
            limparFormSuspeito();
            await carregarSuspeitos();
            if (dossieAtual) abrirPastaDossie(dossieAtual.Id);
        }

        async function inativarSuspeitoAPI(id) {
            if (!confirm('Deseja inativar este suspeito? Ele não poderá ser vinculado a novos casos.')) return;
            const res = await api(`/api/suspeitos/${id}/inativar`, { method: 'PATCH' });
            showMessage(res.mensagem, res.codigo);
            await carregarSuspeitos();
        }

        async function excluirSuspeitoAPI(id) {
            if (!confirm('Confirmar exclusão física permanente deste suspeito?')) return;
            const res = await api(`/api/suspeitos/${id}`, { method: 'DELETE' });
            showMessage(res.mensagem, res.codigo);
            await carregarSuspeitos();
        }
