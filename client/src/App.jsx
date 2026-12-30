import Capa from "./Capa.jsx";
import { useEffect, useState } from "react";
import "./App.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:3000";

const normalizar = (texto) =>
  texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

const MODOS = {
  diario: { botao: "📅 Diário", nome: "Desafio diário" },
  facil: { botao: "🙂 Fácil", nome: "Fácil" },
  subita: { botao: "⚡ Morte súbita", nome: "Endless: morte súbita", vidas: 1 },
  vidas: { botao: "❤️ 5 vidas", nome: "Endless: 5 vidas", vidas: 5 },
  dificil: { botao: "💀 Difícil", nome: "Difícil" },
  relogio: { botao: "⏱️ Relógio", nome: "Contra o relógio" },
  tema: { botao: "🗂️ Temas", nome: "Por tema" },
  desafio: { nome: "Desafio de amigo" }
};
const TEMAS = {
  franquia: ["Mario", "Zelda", "Pokémon", "Resident Evil", "Grand Theft Auto", "Call of Duty", "Assassin's Creed", "God of War", "Final Fantasy", "Sonic"],
  console: ["PC (Microsoft Windows)", "PlayStation", "PlayStation 2", "PlayStation 4", "Xbox 360", "Nintendo 64", "Super Nintendo Entertainment System", "Nintendo Switch"],
  decada: ["1980", "1990", "2000", "2010", "2020"]
};
const PARAMETROS = new URLSearchParams(window.location.search);
const DESAFIO = Number(PARAMETROS.get("jogo")) || 0;
const NOVA_CORRIDA = { acertos: 0, perdidos: 0, usados: [] };

function lerRecorde(modo) {
  return Number(localStorage.getItem(`gamedle-recorde-${modo}`)) || 0;
}

function App() {
  const [corrida, setCorrida] = useState(NOVA_CORRIDA);
  const [tema, setTema] = useState("franquia:Mario");
  const [avisoTema, setAvisoTema] = useState(false);
  const [fim, setFim] = useState(0);
  const [tempo, setTempo] = useState(120);
  const [agora, setAgora] = useState(Date.now());

  useEffect(() => {
    const id = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const [titulos, setTitulos] = useState([]);
  const [destaque, setDestaque] = useState(-1);
  const [listaAberta, setListaAberta] = useState(false);
  const [jogo, setJogo] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [modo, setModo] = useState(DESAFIO ? "desafio" : "diario");
  const [resposta, setResposta] = useState("");
  const [tentativas, setTentativas] = useState([]);
  const [mensagem, setMensagem] = useState("");
  const [erros, setErros] = useState(0);
  const [acertou, setAcertou] = useState(false);
  const [finalizado, setFinalizado] = useState(false);
  const [estatisticas, setEstatisticas] = useState(() => {
    const dadosSalvos = localStorage.getItem("gamedle-estatisticas");

    if (dadosSalvos) {
      return JSON.parse(dadosSalvos);
    }

    return {
      jogos: 0,
      vitorias: 0,
      sequencia: 0,
      melhorSequencia: 0
    };
  });
  const [dataDesafio, setDataDesafio] = useState("");
  const [mostrarAjuda, setMostrarAjuda] = useState(false);
  const [temaClaro, setTemaClaro] = useState(() => {
  return localStorage.getItem("gamedle-tema") === "claro";
});



  useEffect(() => {
    fetch(`${API_URL}/api/games/titles`)
      .then((response) => (response.ok ? response.json() : []))
      .then(setTitulos)
      .catch(() => setTitulos([]));
  }, []);

  async function carregarJogo(url) {
    setCarregando(true);
    setErro("");
    setMensagem("");
    setResposta("");
    setTentativas([]);
    setErros(0);
    setAcertou(false);
    setFinalizado(false);
    setDataDesafio("");

    try {
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error("Não foi possível carregar o jogo.");
      }

      const data = await response.json();

      setJogo(data.jogo);
      setAvisoTema(Boolean(data.semTema));
      setDataDesafio(data.data);
    } catch (error) {
      setErro("Não foi possível carregar o novo jogo.");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
  localStorage.setItem(
    "gamedle-tema",
    temaClaro ? "claro" : "escuro"
  );
}, [temaClaro]);

  useEffect(() => {
    async function carregarJogoDiario() {
      try {
        const response = await fetch(
          DESAFIO
            ? `${API_URL}/api/games/jogo/${DESAFIO}`
            : `${API_URL}/api/games/daily`
        );

        if (!response.ok) {
          throw new Error("Não foi possível carregar o jogo.");
        }

        const data = await response.json();
        setJogo(data.jogo);
        setDataDesafio(data.data);
      } catch (error) {
        setErro("Não foi possível conectar com o servidor.");
      } finally {
        setCarregando(false);
      }
    }

    carregarJogoDiario();
  }, []);

  useEffect(() => {
    if (!dataDesafio) {
      return;
    }

    const chave = `gamedle-diario-${dataDesafio}`;
    const resultadoSalvo = localStorage.getItem(chave);

    if (!resultadoSalvo) {
      return;
    }

    const resultado = JSON.parse(resultadoSalvo);

    setTentativas(resultado.tentativas);
    setErros(resultado.erros);
    setAcertou(resultado.acertou);
    setFinalizado(resultado.finalizado ?? true);
    setMensagem(resultado.mensagem);
  }, [dataDesafio]);

  function urlDoModo(qual, usados = [], escolhido = tema) {
    if (qual === "tema") {
      const [tipo, valor] = escolhido.split(":");
      return `${API_URL}/api/games/free?${tipo}=${encodeURIComponent(valor)}&excluir=${usados.join(",")}`;
    }
    const nivel = qual === "facil" || qual === "dificil" ? qual : "todos";
    return `${API_URL}/api/games/free?nivel=${nivel}&excluir=${usados.join(",")}`;
  }

  function trocarModo(novo) {
    if (novo === modo) return;
    setModo(novo);
    setCorrida(NOVA_CORRIDA);
    setFim(0);
    setTempo(120);
    carregarJogo(
      novo === "diario" ? `${API_URL}/api/games/daily` : urlDoModo(novo)
    );
  }

  function proximoJogo(recomecar) {
    const usados = recomecar ? [] : [...corrida.usados, jogo.id];
    setCorrida(recomecar ? NOVA_CORRIDA : { ...corrida, usados });
    carregarJogo(urlDoModo(modo, usados));
  }

  const esgotado = modo === "relogio" && fim > 0 && tempo === 0;
  const parado = modo === "relogio" && (!fim || esgotado);

  useEffect(() => {
    if (!fim || carregando || tempo === 0) return;
    const id = setTimeout(() => setTempo(tempo - 1), 1000);
    return () => clearTimeout(id);
  }, [fim, tempo, carregando]);

  useEffect(() => {
    if (modo !== "relogio" || !finalizado || !fim || tempo === 0) return;
    const id = setTimeout(() => proximoJogo(false), 1500);
    return () => clearTimeout(id);
  }, [finalizado, esgotado]);

  function comecarRelogio() {
    const recomecar = fim > 0;
    setTempo(120);
    setFim(Date.now());
    setCorrida(NOVA_CORRIDA);
    if (recomecar) proximoJogo(true);
  }

  async function desafiarAmigo() {
    const link = `${window.location.origin}${window.location.pathname}?jogo=${jogo.id}&t=${acertou ? tentativas.length : 0}`;
    try {
      await navigator.clipboard.writeText(link);
      setMensagem("Link do desafio copiado!");
    } catch (error) {
      setMensagem(`Copie o link: ${link}`);
    }
  }

  function registrarResultado(vitoria) {
    if (MODOS[modo].vidas || modo === "relogio") {
      const acertos = corrida.acertos + (vitoria ? 1 : 0);
      setCorrida({
        ...corrida,
        acertos,
        perdidos: corrida.perdidos + (vitoria ? 0 : 1)
      });
      if (acertos > lerRecorde(modo)) {
        localStorage.setItem(`gamedle-recorde-${modo}`, String(acertos));
      }
    }
    setEstatisticas((atual) => {
      const novaSequencia = vitoria ? atual.sequencia + 1 : 0;

      const novasEstatisticas = {
        jogos: atual.jogos + 1,
        vitorias: vitoria ? atual.vitorias + 1 : atual.vitorias,
        sequencia: novaSequencia,
        melhorSequencia: Math.max(
          atual.melhorSequencia,
          novaSequencia
        )
      };

      localStorage.setItem(
        "gamedle-estatisticas",
        JSON.stringify(novasEstatisticas)
      );

      return novasEstatisticas;
    });
  }

  function salvarResultadoDiario(dados) {
    if (modo !== "diario" || !dataDesafio) {
      return;
    }

    const chave = `gamedle-diario-${dataDesafio}`;

    localStorage.setItem(
      chave,
      JSON.stringify(dados)
    );
  }

  function enviarResposta(event, pulo = false) {
    event.preventDefault();

    if (finalizado || parado || carregando) {
      return;
    }

    const respostaLimpa = pulo
      ? `⏭️ Pulou (${tentativas.length + 1})`
      : resposta.trim();

    if (!respostaLimpa) {
      setMensagem("Digite uma resposta antes de tentar.");
      return;
    }

    if (tentativas.map(normalizar).includes(normalizar(respostaLimpa))) {
      setMensagem("Você já tentou essa resposta.");
      return;
    }

    const novasTentativas = [...tentativas, respostaLimpa];

    setTentativas(novasTentativas);
    setResposta("");

    const respostasAceitas = [
      jogo.titulo,
      ...(jogo.aliases || [])
    ].map(normalizar);

    const respostaEstaCorreta = respostasAceitas.includes(
      normalizar(respostaLimpa)
    );

    if (respostaEstaCorreta) {
      const mensagemFinal = `🎉 Você acertou! O jogo era ${jogo.titulo}.`;

      setAcertou(true);
      setFinalizado(true);
      registrarResultado(true);
      setMensagem(mensagemFinal);

      salvarResultadoDiario({
        tentativas: novasTentativas,
        erros,
        acertou: true,
        finalizado: true,
        mensagem: mensagemFinal
      });
    } else {
      setErros((valorAtual) => valorAtual + 1);

      if (novasTentativas.length >= 6) {
        const mensagemFinal = `Fim de jogo. A resposta era ${jogo.titulo}.`;
        const errosFinais = erros + 1;

        setErros(errosFinais);
        setFinalizado(true);
        registrarResultado(false);
        setMensagem(mensagemFinal);

        salvarResultadoDiario({
          tentativas: novasTentativas,
          erros: errosFinais,
          acertou: false,
          finalizado: true,
          mensagem: mensagemFinal
        });
      } else {
        const aviso = "Ainda não. Tente novamente.";
        setMensagem(aviso);
        salvarResultadoDiario({
          tentativas: novasTentativas,
          erros: erros + 1,
          acertou: false,
          finalizado: false,
          mensagem: aviso
        });
      }
    }
  }

  const busca = normalizar(resposta);
  const sugestoes =
    busca.length < 2
      ? []
      : titulos
          .filter((item) =>
            [item.titulo, ...item.aliases].some((nome) =>
              normalizar(nome).includes(busca)
            )
          )
          .slice(0, 8);

  function escolher(titulo) {
    setResposta(titulo);
    setListaAberta(false);
    setDestaque(-1);
  }

  function navegarSugestoes(event) {
    if (!listaAberta || sugestoes.length === 0) return;

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const passo = event.key === "ArrowDown" ? 1 : -1;
      setDestaque((atual) =>
        atual < 0 && passo < 0
          ? sugestoes.length - 1
          : (atual + passo + sugestoes.length) % sugestoes.length
      );
    } else if (event.key === "Enter" && sugestoes[destaque]) {
      event.preventDefault();
      escolher(sugestoes[destaque].titulo);
    } else if (event.key === "Escape") {
      setListaAberta(false);
    }
  }

  function iniciarNovaRodada() {
    setResposta("");
    setTentativas([]);
    setMensagem("");
    setErros(0);
    setAcertou(false);
    setFinalizado(false);
  }

  async function compartilharResultado() {
    const pontuacao = Math.max(0, 100 - erros * 20);

    const quadrados = Array.from({ length: 6 }, (_, i) => {
      const tentativa = tentativas[i];
      if (!tentativa) return "⬜";
      if (acertou && i === tentativas.length - 1) return "🟩";
      return tentativa.startsWith("⏭️") ? "⬛" : "🟥";
    }).join("");

    const resultado = [
      `🎮 Gamedle · ${MODOS[modo].nome}${modo === "diario" ? ` · ${dataDesafio.split("-").reverse().join("/")}` : ""}`,
      quadrados,
      `🏆 Pontuação: ${pontuacao}`
    ].join("\n");

    try {
      if (navigator.share) {
        await navigator.share({
          title: "Meu resultado no Gamedle",
          text: resultado
        });

        return;
      }

      await navigator.clipboard.writeText(resultado);
      setMensagem("Resultado copiado para a área de transferência!");
    } catch (error) {
      setMensagem("Não foi possível compartilhar o resultado.");
    }
  }

  if (carregando && !jogo) {
    return (
      <div className="loading-screen">
        <h1>🎮 Gamedle</h1>
        <p>Carregando desafio...</p>
      </div>
    );
  }

  if (erro || !jogo) {
    return (
      <div className="loading-screen erro">
        <h1>😕 Ops!</h1>
        <p>{erro || "Jogo não encontrado."}</p>
      </div>
    );
  }


  return (
    <div className={temaClaro ? "app light-theme" : "app"}>
      <header className="site-header">
        <a href="/" className="brand">
          <span className="brand-icon">🎮</span>
          <span className="brand-name">Gamedle</span>
        </a>

        <div className="header-actions">
          <button
            type="button"
            className="small-button"
            onClick={() => setMostrarAjuda(true)}
            aria-label="Como jogar"
          >
            ?
          </button>
          <button
  type="button"
  className="small-button"
  onClick={() => setTemaClaro((temaAtual) => !temaAtual)}
  aria-label="Alternar tema"
>
  {temaClaro ? "🌙" : "☀️"}
</button>
        </div>
      </header>

      {mostrarAjuda && (
        <div
          className="modal-backdrop"
          onClick={() => setMostrarAjuda(false)}
        >
          <section
            className="help-modal"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="help-title"
          >
            <button
              type="button"
              className="modal-close"
              onClick={() => setMostrarAjuda(false)}
              aria-label="Fechar instruções"
            >
              ×
            </button>

            <p className="eyebrow">Como jogar</p>

            <h2 id="help-title">Descubra o videogame</h2>

            <ol className="instructions-list">
              <li>A imagem começa pixelada.</li>
              <li>Digite o nome de um videogame.</li>
              <li>Você tem seis tentativas.</li>
              <li>A cada erro, os pixels diminuem e um pedaço da capa é revelado.</li>
              <li>Cada erro reduz sua pontuação.</li>
              <li>Acerte com menos erros para conseguir mais pontos.</li>
            </ol>

            <button
              type="button"
              className="primary-button full-width"
              onClick={() => setMostrarAjuda(false)}
            >
              Entendi
            </button>
          </section>
        </div>
      )}

      <main className={carregando ? "game-container carregando" : "game-container"}>
        <section className="game-heading">
          <p className="eyebrow">Desafio de videogames</p>

          <h1>Qual jogo é esse?</h1>

          <p className="game-description">
            A imagem começa pixelada. A cada erro, mais partes dela aparecem, mas sua pontuação diminui.
          </p>
        </section>

        <section className="mode-switcher">
          {Object.entries(MODOS).filter(([, info]) => info.botao).map(([chave, info]) => (
            <button
              key={chave}
              type="button"
              className={modo === chave ? "mode-button active" : "mode-button"}
              onClick={() => trocarModo(chave)}
            >
              {info.botao}
            </button>
          ))}
        </section>

        <section className="game-cover">
          <Capa
            src={jogo.coverUrl}
            semente={jogo.id}
            erros={erros}
            revelada={finalizado}
            oculta={modo === "relogio" && !fim}
          />
          {parado && (
            <button type="button" className="primary-button start-button" onClick={comecarRelogio} disabled={carregando}>
              {esgotado ? `Tempo esgotado: ${corrida.acertos} acertos. Jogar de novo` : "▶ Começar (2 minutos)"}
            </button>
          )}
        </section>

        {modo === "desafio" && (
          <p className="run-score">
            {Number(PARAMETROS.get("t"))
              ? `Seu amigo acertou em ${Number(PARAMETROS.get("t"))} tentativas. E você?`
              : "Seu amigo não acertou esse. E você?"}
          </p>
        )}

        {modo === "tema" && (
          <div className="run-score">
            <select
              className="theme-select"
              value={tema}
              onChange={(event) => {
                setTema(event.target.value);
                setCorrida(NOVA_CORRIDA);
                carregarJogo(urlDoModo("tema", [], event.target.value));
              }}
            >
              {Object.entries(TEMAS).map(([tipo, valores]) => (
                <optgroup key={tipo} label={{ franquia: "Franquia", console: "Console", decada: "Década" }[tipo]}>
                  {valores.map((valor) => (
                    <option key={valor} value={`${tipo}:${valor}`}>
                      {tipo === "decada" ? `Anos ${valor}` : valor}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            {avisoTema && <p>Ainda não há jogos desse tema. Este é um jogo aleatório.</p>}
          </div>
        )}

        {modo === "relogio" && (
          <div className="run-score">
            <p>
              Tempo: <strong>{tempo}s</strong> · Acertos: <strong>{corrida.acertos}</strong>
              {" "}· Recorde: <strong>{lerRecorde(modo)}</strong>
            </p>
          </div>
        )}

        {MODOS[modo].vidas && (
          <p className="run-score">
            Acertos: <strong>{corrida.acertos}</strong> · Vidas:{" "}
            <strong>{Math.max(0, MODOS[modo].vidas - corrida.perdidos)}</strong>
            {" "}· Recorde: <strong>{lerRecorde(modo)}</strong>
          </p>
        )}

        {finalizado && (
          <section className="result-panel">
            <div className="result-icon">
              {acertou ? "🏆" : "😅"}
            </div>

            <p className="eyebrow">
              {acertou ? "Parabéns!" : "Rodada encerrada"}
            </p>

            <h2>
              {acertou ? "Você acertou!" : "Não foi dessa vez"}
            </h2>

            <p className="result-message">
              O jogo era:
            </p>

            <strong className="result-title">
              {jogo.titulo}
            </strong>

            <div className="result-grid">
              <div>
                <strong>{tentativas.length}/6</strong>
                <span>Tentativas</span>
              </div>

              <div>
                <strong>
                  {Math.max(0, 100 - erros * 20)}
                </strong>
                <span>Pontuação</span>
              </div>
            </div>

            <button
              type="button"
              className="secondary-button full-width"
              onClick={compartilharResultado}
            >
              Compartilhar resultado
            </button>
            <button type="button" className="secondary-button full-width" onClick={desafiarAmigo}>
              Desafiar um amigo
            </button>
          </section>
        )}

        {modo === "diario" && finalizado && (
          <p className="daily-locked-message">
            Próximo desafio em{" "}
            <strong>
              {new Date(86400000 - ((agora - 3 * 3600000) % 86400000)).toISOString().slice(11, 19)}
            </strong>
          </p>
        )}

        <section className="status-grid">
          <div className="status-card">
            <span>Tentativas</span>
            <strong>{tentativas.length}/6</strong>
          </div>

          <div className="status-card">
            <span>Pontuação</span>
            <strong>{Math.max(0, 100 - erros * 20)}</strong>
          </div>
        </section>

        <section className="section">
          <p className="eyebrow">Sua resposta</p>

          <h2>Digite um videogame</h2>

          <form className="guess-form" onSubmit={enviarResposta}>
            <div className="guess-field">
              <input
                className="guess-input"
                type="text"
                placeholder="Ex.: Minecraft"
                value={resposta}
                autoComplete="off"
                onChange={(event) => {
                  setResposta(event.target.value);
                  setListaAberta(true);
                  setDestaque(-1);
                }}
                onKeyDown={navegarSugestoes}
                onBlur={() => setListaAberta(false)}
                disabled={finalizado || parado || carregando}
              />
              {listaAberta && sugestoes.length > 0 && (
                <ul className="suggestions">
                  {sugestoes.map((item, index) => (
                    <li
                      key={item.titulo}
                      className={index === destaque ? "active" : ""}
                      onMouseDown={(event) => {
                        event.preventDefault();
                        escolher(item.titulo);
                      }}
                    >
                      {item.titulo}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <button
              className="primary-button"
              type="submit"
              disabled={finalizado || parado || carregando}
            >
              Adivinhar
            </button>
          </form>
            <button
              type="button"
              className="secondary-button full-width skip-button"
              onClick={() => enviarResposta({ preventDefault() {} }, true)}
              disabled={finalizado || parado || carregando}
            >
              ⏭️ Pular (gasta uma tentativa)
            </button>

          {mensagem && <p className="feedback">{mensagem}</p>}
        </section>

        <section className="section">
          <div className="section-title">
            <div>
              <p className="eyebrow">Histórico da rodada</p>
              <h2>Suas tentativas</h2>
            </div>
          </div>

          <ol className="attempts-list">
            {Array.from({ length: 6 }).map((_, index) => (
              <li key={index} className="attempt-row">
                <span>{index + 1}</span>
                <strong>
                  {tentativas[index] || "Aguardando tentativa"}
                </strong>
              </li>
            ))}
          </ol>
        </section>

        <section className="section statistics-section">
          <div className="section-title">
            <div>
              <p className="eyebrow">Seu desempenho</p>
              <h2>Estatísticas</h2>
            </div>
          </div>

          <div className="statistics-grid">
            <div className="statistic-card">
              <strong>{estatisticas.jogos}</strong>
              <span>Jogos</span>
            </div>

            <div className="statistic-card">
              <strong>{estatisticas.vitorias}</strong>
              <span>Vitórias</span>
            </div>

            <div className="statistic-card">
              <strong>{estatisticas.sequencia}</strong>
              <span>Sequência atual</span>
            </div>

            <div className="statistic-card">
              <strong>{estatisticas.melhorSequencia}</strong>
              <span>Melhor sequência</span>
            </div>
          </div>
        </section>

        {modo !== "diario" && modo !== "relogio" && (!MODOS[modo].vidas || finalizado) && (
          <button
            type="button"
            className="secondary-button full-width"
            onClick={() => proximoJogo(corrida.perdidos >= MODOS[modo].vidas)}
          >
            {corrida.perdidos >= MODOS[modo].vidas
              ? `Fim de jogo: ${corrida.acertos} acertos. Recomeçar`
              : "Próximo jogo"}
          </button>
        )}
      </main>

      <footer className="site-footer">
        <p>Gamedle — adivinhe videogames famosos.</p>
      </footer>
    </div>
  );
}

export default App;