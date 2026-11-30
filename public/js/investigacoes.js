        // --- ARQUIVO CENTRAL & INVESTIGAÇÕES (RF013 – RF019) ---
        async function carregarInvestigacoes() {
            casesData = await api('/api/investigacoes');
            renderBoxes();
        }

        function renderBoxes() {
            const l1 = document.getElementById('archive-list-1');
            const l2 = document.getElementById('archive-list-2');
            l1.innerHTML = '';
            l2.innerHTML = '';

            casesData.forEach((c, index) => {
                const folder = document.createElement('div');
                folder.className = 'archive-folder';
                folder.style.zIndex = Math.max(1, 50 - index);
                folder.onclick = () => abrirPastaDossie(c.Id);
                folder.innerHTML = `
                    <div class="folder-tab-top" style="left: ${10 + (index * 15 % 65)}%;">${c.NumeroInquerito}</div>
                    <div class="folder-title-view">${c.Titulo}</div>
                    <div class="text-xs font-bold px-2 py-0.5 rounded bg-black/15 text-amber-950">${c.Status} • Resp: ${c.ResponsavelNome}</div>
                `;
                if (Number(c.Caixa) === 1) l1.appendChild(folder);
                else l2.appendChild(folder);
            });
            document.getElementById('capacity-indicator').innerText = String(casesData.length).padStart(2, '0') + '/' + maxCapacity;
        }

        function switchBox(boxNum) {
            const b1 = document.getElementById('btn-box1');
            const b2 = document.getElementById('btn-box2');
            const l1 = document.getElementById('archive-list-1');
            const l2 = document.getElementById('archive-list-2');
            const isBox1 = boxNum === 1;

            b1.className = isBox1 ? 'bg-yellow-600 text-white px-6 py-2 rounded-t-lg font-bold border-b-4 border-yellow-800 flex-1 transition' : 'bg-gray-600 text-white px-6 py-2 rounded-t-lg font-bold border-b-4 border-gray-800 opacity-60 hover:opacity-100 flex-1 transition';
            b2.className = !isBox1 ? 'bg-yellow-600 text-white px-6 py-2 rounded-t-lg font-bold border-b-4 border-yellow-800 flex-1 transition' : 'bg-gray-600 text-white px-6 py-2 rounded-t-lg font-bold border-b-4 border-gray-800 opacity-60 hover:opacity-100 flex-1 transition';
            l1.classList.toggle('hidden-view', !isBox1);
            l2.classList.toggle('hidden-view', isBox1);
        }

        async function abrirModalNovaInvestigacao() {
            await carregarSuspeitos();
            const selResp = document.getElementById('nova-inv-resp');
            selResp.innerHTML = listaInvestigadores.map(i => `<option value="${i.Id}" ${i.Id === usuarioAtual.id ? 'selected' : ''}>${i.Nome} (${i.Unidade})</option>`).join('');

            const selSusp = document.getElementById('nova-inv-susp');
            const ativos = listaSuspeitos.filter(s => s.Status === 'ATIVO');
            selSusp.innerHTML = '<option value="">-- Nenhum suspeito vinculado --</option>' +
                ativos.map(s => `<option value="${s.Id}">${s.Nome} — CPF: ${formatarCPF(s.Cpf)}</option>`).join('');

            document.getElementById('nova-inv-num').value = `ISP-2026-${String(Math.floor(1000 + Math.random() * 9000))}`;
            document.getElementById('nova-inv-titulo').value = '';
            document.getElementById('modal-nova-inv').classList.remove('hidden-view');
        }

        async function criarInvestigacaoAPI() {
            const res = await api('/api/investigacoes', {
                method: 'POST',
                body: JSON.stringify({
                    numeroInquerito: document.getElementById('nova-inv-num').value,
                    titulo: document.getElementById('nova-inv-titulo').value,
                    codInvestigador: Number(document.getElementById('nova-inv-resp').value),
                    codSuspeito: document.getElementById('nova-inv-susp').value ? Number(document.getElementById('nova-inv-susp').value) : null
                })
            });
            fecharModal('modal-nova-inv');
            showMessage(res.mensagem, res.codigo);
            await carregarInvestigacoes();
            abrirPastaDossie(res.dado.Id);
        }

        async function abrirPastaDossie(id) {
            await Promise.all([carregarSuspeitos(), carregarEvidencias()]);
            dossieAtual = await api(`/api/investigacoes/${id}`);
            const aberta = dossieAtual.Status === 'ABERTA';

            document.getElementById('dossie-num').innerText = dossieAtual.NumeroInquerito;
            document.getElementById('dossie-status-badge').innerText = dossieAtual.Status;
            document.getElementById('dossie-abertura').value = dossieAtual.DataAbertura;
            document.getElementById('dossie-fechamento').value = dossieAtual.DataFechamento || 'Em andamento';
            document.getElementById('draft-title').value = dossieAtual.Titulo;
            document.getElementById('draft-box').value = String(dossieAtual.Caixa || 1);

            document.getElementById('dossie-acoes-status').classList.toggle('hidden-view', !aberta);
            document.getElementById('btn-salvar-dossie').classList.toggle('hidden-view', !aberta);

            const boxJust = document.getElementById('box-justificativa');
            if (dossieAtual.Justificativa) {
                boxJust.classList.remove('hidden-view');
                document.getElementById('dossie-justificativa-texto').innerText = dossieAtual.Justificativa;
            } else {
                boxJust.classList.add('hidden-view');
            }

            const selSusp = document.getElementById('dossie-select-suspeito');
            selSusp.disabled = !aberta;
            const opcoesSusp = listaSuspeitos.filter(s => s.Status === 'ATIVO' || s.Id === dossieAtual.CodSuspeito);
            selSusp.innerHTML = '<option value="">Nenhum suspeito principal associado</option>' +
                opcoesSusp.map(s => `<option value="${s.Id}" ${s.Id === dossieAtual.CodSuspeito ? 'selected' : ''}>${s.Nome} — CPF: ${formatarCPF(s.Cpf)} [${s.Status}]</option>`).join('');
            renderizarCardSuspeitoDossie();

            const selEv = document.getElementById('dossie-select-evidencia');
            selEv.disabled = !aberta;
            const evAtivas = listaEvidencias.filter(e => e.Status === 'ATIVO' && !dossieAtual.evidencias.some(v => v.Id === e.Id));
            selEv.innerHTML = '<option value="">Selecione uma evidência ATIVA...</option>' +
                evAtivas.map(e => `<option value="${e.Id}">${e.Protocolo} (${e.Tipo}) — ${e.Descricao}</option>`).join('');
            renderizarEvidenciasDossie(aberta);

            const selResp = document.getElementById('dossie-select-responsavel');
            selResp.disabled = !aberta;
            selResp.innerHTML = listaInvestigadores.map(i => `<option value="${i.Id}" ${i.Id === dossieAtual.CodInvestigador ? 'selected' : ''}>${i.Nome} (${i.Unidade})</option>`).join('');
            document.getElementById('container-historico').innerHTML = dossieAtual.historico.map(h => `
                <div class="crud-card flex justify-between items-center text-sm">
                    <div><strong>${h.InvestigadorNome}</strong> (${h.Unidade})</div>
                    <div class="font-mono text-xs text-gray-600">Início: ${h.DataInicio} | Fim: ${h.DataFim || 'Vigente (Atual)'}</div>
                </div>
            `).join('');

            switchView('view-folder');
            switchTab('tab-desc', document.querySelector('.tab-btn'));
        }

        function renderizarCardSuspeitoDossie() {
            const box = document.getElementById('dossie-suspeito-detalhe');
            if (!dossieAtual.CodSuspeito) {
                box.innerHTML = '<p class="text-sm text-gray-500 italic">Nenhum suspeito principal associado.</p>';
                return;
            }
            box.innerHTML = `
                <div class="flex justify-between items-center w-full">
                    <div>
                        <div class="font-bold text-gray-800">${dossieAtual.SuspeitoNome} <span class="text-xs px-2 py-0.5 rounded bg-gray-200">${dossieAtual.SuspeitoStatus}</span></div>
                        <div class="text-xs font-mono text-gray-600">CPF: ${formatarCPF(dossieAtual.SuspeitoCpf)} ${dossieAtual.SuspeitoApelido ? `| Vulgo: ${dossieAtual.SuspeitoApelido}` : ''}</div>
                    </div>
                    <button onclick="enviarEntidadeParaMural('SUSPEITO', ${dossieAtual.CodSuspeito})" class="btn-action btn-mural text-xs"><i class="fa-solid fa-thumbtack"></i> Pro Mural</button>
                </div>
            `;
        }

        function renderizarEvidenciasDossie(aberta) {
            const cont = document.getElementById('container-evidences');
            if (!dossieAtual.evidencias || dossieAtual.evidencias.length === 0) {
                cont.innerHTML = '<p class="text-sm text-gray-500 italic">Nenhuma evidência associada.</p>';
                return;
            }
            cont.innerHTML = dossieAtual.evidencias.map(ev => `
                <div class="crud-card flex justify-between items-center">
                    <div>
                        <div class="font-bold text-sm text-gray-800">${ev.Protocolo} — ${ev.Tipo} <span class="text-xs px-2 py-0.5 rounded bg-gray-200">${ev.Status}</span></div>
                        <div class="text-xs text-gray-600">${ev.Descricao} (${ev.LocalColeta})</div>
                    </div>
                    <div class="flex gap-2">
                        <button onclick="enviarEntidadeParaMural('EVIDENCIA', ${ev.Id})" class="btn-action btn-mural text-xs"><i class="fa-solid fa-thumbtack"></i> Pro Mural</button>
                        ${aberta ? `<button onclick="desvincularEvidenciaDossie(${ev.Id})" class="btn-action btn-delete text-xs">Desvincular</button>` : ''}
                    </div>
                </div>
            `).join('');
        }

        function vincularEvidenciaAoDossie() {
            const evId = Number(document.getElementById('dossie-select-evidencia').value);
            if (!evId) return;
            const ev = listaEvidencias.find(e => e.Id === evId);
            if (ev) {
                dossieAtual.evidencias.push(ev);
                abrirPastaDossieRenderLocal();
            }
        }

        function desvincularEvidenciaDossie(evId) {
            dossieAtual.evidencias = dossieAtual.evidencias.filter(e => e.Id !== evId);
            abrirPastaDossieRenderLocal();
        }

        function abrirPastaDossieRenderLocal() {
            const selEv = document.getElementById('dossie-select-evidencia');
            const evAtivas = listaEvidencias.filter(e => e.Status === 'ATIVO' && !dossieAtual.evidencias.some(v => v.Id === e.Id));
            selEv.innerHTML = '<option value="">Selecione uma evidência ATIVA...</option>' +
                evAtivas.map(e => `<option value="${e.Id}">${e.Protocolo} (${e.Tipo}) — ${e.Descricao}</option>`).join('');
            renderizarEvidenciasDossie(dossieAtual.Status === 'ABERTA');
        }

        async function salvarDossieAtual() {
            const selSuspVal = document.getElementById('dossie-select-suspeito').value;
            const res = await api(`/api/investigacoes/${dossieAtual.Id}`, {
                method: 'PUT',
                body: JSON.stringify({
                    titulo: document.getElementById('draft-title').value,
                    caixa: Number(document.getElementById('draft-box').value),
                    codInvestigador: Number(document.getElementById('dossie-select-responsavel').value),
                    codSuspeito: selSuspVal ? Number(selSuspVal) : null,
                    evidenciasIds: dossieAtual.evidencias.map(e => e.Id)
                })
            });
            showMessage(res.mensagem, res.codigo);
            await abrirPastaDossie(dossieAtual.Id);
        }

        async function encerrarCaso(acao) {
            const justificativa = prompt(`Informe a justificativa obrigatória para ${acao === 'concluir' ? 'CONCLUIR' : 'CANCELAR'} a investigação:`);
            if (justificativa === null) return;
            const res = await api(`/api/investigacoes/${dossieAtual.Id}/${acao}`, {
                method: 'PATCH',
                body: JSON.stringify({ justificativa })
            });
            showMessage(res.mensagem, res.codigo);
            await abrirPastaDossie(dossieAtual.Id);
        }

        async function excluirInvestigacaoAtual() {
            if (!confirm('Atenção: exclusão física permanente da investigação e seu histórico. Confirmar?')) return;
            const res = await api(`/api/investigacoes/${dossieAtual.Id}`, { method: 'DELETE' });
            showMessage(res.mensagem, res.codigo);
            dossieAtual = null;
            switchView('view-archive');
        }
