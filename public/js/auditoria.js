        // --- EVIDÊNCIA DO BANCO DE DADOS (PRINT) ---
        async function abrirAuditoriaBD() {
            const dados = await api('/api/auditoria');
            document.getElementById('auditoria-meta').innerText =
                `Arquivo: ${dados.bancoDados} | Usuário Logado: ${dados.sessaoAtiva.nome} (${dados.sessaoAtiva.email}) | Consulta: ${dados.timestamp}`;

            const cont = document.getElementById('auditoria-conteudo');
            cont.innerHTML = Object.entries(dados.tabelas).map(([tabela, rows]) => `
                <div class="bg-gray-800 border border-gray-700 rounded p-3">
                    <div class="text-yellow-400 font-bold mb-1">TABELA: ${tabela} (${rows.length} registro(s))</div>
                    <pre class="overflow-x-auto text-emerald-300">${JSON.stringify(rows, null, 2)}</pre>
                </div>
            `).join('');

            document.getElementById('modal-auditoria').classList.remove('hidden-view');
        }
