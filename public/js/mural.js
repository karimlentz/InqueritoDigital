        // --- MURAL PERSISTIDO NO SQLITE (RF020) ---
        const muralArea = document.getElementById('view-mural');
        const canvas = document.getElementById('draw-layer');
        const ctx = canvas.getContext('2d');
        let activeElement = null, offsetX = 0, offsetY = 0, zIndexCounter = 100;
        let currentTool = null, threadStartNode = null, isDrawing = false, tracoAtual = [];

        async function carregarMural() {
            const dados = await api('/api/mural');
            const area = document.getElementById('mural-dynamic-area');
            area.innerHTML = '';

            dados.itens.forEach(item => renderizarItemMuralDOM(item));

            const svg = document.getElementById('svg-layer');
            svg.innerHTML = '';
            dados.conexoes.forEach(c => {
                const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
                line.dataset.source = `mural_item_${c.CodItemOrigem}`;
                line.dataset.target = `mural_item_${c.CodItemDestino}`;
                line.setAttribute('stroke', '#ef4444');
                line.setAttribute('stroke-width', '3');
                line.setAttribute('stroke-dasharray', '8,4');
                svg.appendChild(line);
            });
            updateThreads();

            ctx.clearRect(0, 0, canvas.width, canvas.height);
            dados.desenhos.forEach(d => {
                const pts = JSON.parse(d.Coordenadas || '[]');
                if (pts.length > 1) {
                    ctx.beginPath();
                    ctx.moveTo(pts[0].x, pts[0].y);
                    ctx.strokeStyle = d.Cor || 'rgba(239, 68, 68, 0.85)';
                    ctx.lineWidth = d.Espessura || 4;
                    ctx.lineCap = 'round';
                    pts.forEach(p => ctx.lineTo(p.x, p.y));
                    ctx.stroke();
                }
            });
        }

        function renderizarItemMuralDOM(item) {
            const area = document.getElementById('mural-dynamic-area');
            const el = document.createElement('div');
            const classeTipo = item.TipoItem === 'SUSPEITO' ? 'ficha-suspeito' : item.TipoItem === 'EVIDENCIA' ? 'ficha-evidencia' : '';
            el.className = `draggable post-it resizable ${classeTipo}`;
            el.id = `mural_item_${item.CodItemMural}`;
            el.dataset.codItem = item.CodItemMural;
            el.style.left = `${item.PosicaoX}px`;
            el.style.top = `${item.PosicaoY}px`;
            if (item.Largura) el.style.width = `${item.Largura}px`;
            if (item.Altura) el.style.height = `${item.Altura}px`;
            el.style.setProperty('--rand', (item.CodItemMural % 10) / 10);

            el.innerHTML = `
                <div class="pin"></div>
                <div class="text-[10px] font-bold uppercase tracking-wider opacity-60 mb-1">${item.TipoItem}</div>
                <textarea class="w-full h-full bg-transparent outline-none resize-none border-none text-gray-900" style="font-family: inherit;" placeholder="Escreva...">${item.Conteudo || ''}</textarea>
            `;

            const ta = el.querySelector('textarea');
            ta.addEventListener('blur', () => {
                api(`/api/mural/itens/${item.CodItemMural}`, {
                    method: 'PUT',
                    body: JSON.stringify({ conteudo: ta.value })
                });
            });

            area.appendChild(el);
        }

        async function addPostIt() {
            const item = await api('/api/mural/itens', {
                method: 'POST',
                body: JSON.stringify({
                    tipoItem: 'POST_IT',
                    conteudo: '',
                    posicaoX: Math.round(window.innerWidth / 2 - 100),
                    posicaoY: Math.round(window.innerHeight / 2 - 100)
                })
            });
            renderizarItemMuralDOM(item);
            showMessage('Post-it salvo no mural.', 'IS_MuralItem');
        }

        async function enviarEntidadeParaMural(tipo, id) {
            let conteudo = '';
            let codSuspeito = null, codEvidencia = null;
            if (tipo === 'SUSPEITO') {
                const s = listaSuspeitos.find(x => x.Id === id);
                if (!s) return;
                codSuspeito = s.Id;
                conteudo = `${s.Nome}${s.Apelido ? ` ("${s.Apelido}")` : ''}\nCPF: ${formatarCPF(s.Cpf)}\nStatus: ${s.Status}`;
            } else {
                const e = listaEvidencias.find(x => x.Id === id);
                if (!e) return;
                codEvidencia = e.Id;
                conteudo = `${e.Protocolo} [${e.Tipo}]\n${e.Descricao}\nLocal: ${e.LocalColeta}`;
            }

            await api('/api/mural/itens', {
                method: 'POST',
                body: JSON.stringify({
                    tipoItem: tipo,
                    conteudo,
                    codSuspeito,
                    codEvidencia,
                    posicaoX: Math.round(window.innerWidth / 2 - 100 + (Math.random() * 80 - 40)),
                    posicaoY: Math.round(window.innerHeight / 2 - 100 + (Math.random() * 80 - 40))
                })
            });
            fecharModal('modal-cadastros');
            switchView('view-mural');
            showMessage('Cópia enviada para o mural individual.', 'IS_ProMural');
        }

        function toggleTool(tool) {
            ['delete', 'pen', 'thread'].forEach(t => document.getElementById(`tool-${t}`).classList.remove('active'));
            muralArea.classList.remove('delete-mode', 'thread-mode');

            if (currentTool === tool) {
                currentTool = null;
                canvas.style.pointerEvents = 'none';
            } else {
                currentTool = tool;
                document.getElementById(`tool-${tool}`).classList.add('active');
                if (tool === 'delete') muralArea.classList.add('delete-mode');
                if (tool === 'thread') muralArea.classList.add('thread-mode');
                canvas.style.pointerEvents = tool === 'pen' ? 'auto' : 'none';
            }
            threadStartNode = null;
        }

        muralArea.addEventListener('mousedown', async (e) => {
            const draggable = e.target.closest('.draggable');
            if (!draggable || e.button !== 0) return;

            if (e.target.tagName.toLowerCase() === 'textarea' || (e.offsetX > draggable.clientWidth - 20 && e.offsetY > draggable.clientHeight - 20)) {
                return;
            }

            const codItem = Number(draggable.dataset.codItem);

            if (currentTool === 'delete') {
                await api(`/api/mural/itens/${codItem}`, { method: 'DELETE' });
                document.querySelectorAll(`#svg-layer line[data-source="${draggable.id}"], #svg-layer line[data-target="${draggable.id}"]`).forEach(l => l.remove());
                draggable.remove();
                return;
            }

            if (currentTool === 'thread') {
                if (!threadStartNode) {
                    threadStartNode = draggable;
                    showMessage('Selecione o segundo item para conectar.', 'IS_Fio');
                } else if (threadStartNode !== draggable) {
                    const origId = Number(threadStartNode.dataset.codItem);
                    await api('/api/mural/conexoes', {
                        method: 'POST',
                        body: JSON.stringify({ codItemOrigem: origId, codItemDestino: codItem })
                    });
                    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
                    line.dataset.source = threadStartNode.id;
                    line.dataset.target = draggable.id;
                    line.setAttribute('stroke', '#ef4444');
                    line.setAttribute('stroke-width', '3');
                    line.setAttribute('stroke-dasharray', '8,4');
                    document.getElementById('svg-layer').appendChild(line);
                    updateThreads();
                    threadStartNode = null;
                    toggleTool(null);
                }
                return;
            }

            activeElement = draggable;
            zIndexCounter++;
            activeElement.style.zIndex = zIndexCounter;
            const rect = activeElement.getBoundingClientRect();
            offsetX = e.clientX - rect.left;
            offsetY = e.clientY - rect.top;
        });

        document.addEventListener('mousemove', (e) => {
            if (activeElement) {
                activeElement.style.left = `${e.clientX - offsetX}px`;
                activeElement.style.top = `${e.clientY - offsetY}px`;
                updateThreads();
            }
        });

        document.addEventListener('mouseup', () => {
            if (activeElement) {
                const codItem = Number(activeElement.dataset.codItem);
                api(`/api/mural/itens/${codItem}`, {
                    method: 'PUT',
                    body: JSON.stringify({
                        posicaoX: parseInt(activeElement.style.left, 10),
                        posicaoY: parseInt(activeElement.style.top, 10),
                        largura: activeElement.offsetWidth,
                        altura: activeElement.offsetHeight
                    })
                });
                activeElement = null;
            }
        });

        function updateThreads() {
            document.querySelectorAll('#svg-layer line').forEach(line => {
                const el1 = document.getElementById(line.dataset.source);
                const el2 = document.getElementById(line.dataset.target);
                if (el1 && el2) {
                    const r1 = el1.getBoundingClientRect();
                    const r2 = el2.getBoundingClientRect();
                    line.setAttribute('x1', r1.left + r1.width / 2);
                    line.setAttribute('y1', r1.top + 15);
                    line.setAttribute('x2', r2.left + r2.width / 2);
                    line.setAttribute('y2', r2.top + 15);
                } else {
                    line.remove();
                }
            });
        }

        function resizeCanvas() {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
            if (usuarioAtual) carregarMural();
        }
        window.addEventListener('resize', resizeCanvas);
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;

        canvas.addEventListener('mousedown', (e) => {
            if (currentTool !== 'pen') return;
            isDrawing = true;
            tracoAtual = [{ x: e.clientX, y: e.clientY }];
            ctx.beginPath();
            ctx.moveTo(e.clientX, e.clientY);
            ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
            ctx.lineWidth = 4;
            ctx.lineCap = 'round';
        });

        canvas.addEventListener('mousemove', (e) => {
            if (!isDrawing) return;
            tracoAtual.push({ x: e.clientX, y: e.clientY });
            ctx.lineTo(e.clientX, e.clientY);
            ctx.stroke();
        });

        canvas.addEventListener('mouseup', () => {
            if (isDrawing && tracoAtual.length > 1) {
                api('/api/mural/desenhos', {
                    method: 'POST',
                    body: JSON.stringify({ coordenadas: tracoAtual })
                });
            }
            isDrawing = false;
            tracoAtual = [];
        });

        async function clearCanvas() {
            await api('/api/mural/limpar', { method: 'DELETE' });
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            document.getElementById('svg-layer').innerHTML = '';
            showMessage('Desenhos e fios removidos do mural.', 'IS_LimparMural');
            toggleTool(null);
        }
