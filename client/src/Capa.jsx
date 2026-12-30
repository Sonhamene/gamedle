import { useEffect, useRef, useState } from "react";

const BLOCOS = [12, 16, 22, 30, 40, 54]; // blocos na largura, por erro
const COLUNAS = 4;
const LINHAS = 5;

// ordem "aleatória" fixa por jogo, para não mudar ao recarregar
function ordemDosPedacos(semente) {
  const peso = (i) => Math.imul((semente + 1) * 7919 + i, 2654435761) >>> 0;
  return [...Array(COLUNAS * LINHAS).keys()].sort((a, b) => peso(a) - peso(b));
}

export default function Capa({ src, semente, erros, revelada, oculta }) {
  const tela = useRef(null);
  const [imagem, setImagem] = useState(null);
  const [zoom, setZoom] = useState(null);

  useEffect(() => {
    const img = new Image();
    img.onload = () => setImagem(img);
    img.src = src;
    return () => {
      img.onload = null;
      setImagem(null);
      setZoom(null);
    };
  }, [src]);

  useEffect(() => {
    const canvas = tela.current;
    const ctx = canvas.getContext("2d");
    if (!imagem) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    const w = (canvas.width = imagem.naturalWidth);
    const h = (canvas.height = imagem.naturalHeight);

    if (revelada) {
      ctx.drawImage(imagem, 0, 0);
      return;
    }

    const pequena = document.createElement("canvas");
    pequena.width = BLOCOS[Math.min(erros, 5)];
    pequena.height = Math.round((pequena.width * h) / w);
    pequena.getContext("2d").drawImage(imagem, 0, 0, pequena.width, pequena.height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(pequena, 0, 0, w, h);

    const pw = w / COLUNAS;
    const ph = h / LINHAS;
    ordemDosPedacos(semente)
      .slice(0, erros)
      .forEach((i) => {
        const x = (i % COLUNAS) * pw;
        const y = Math.floor(i / COLUNAS) * ph;
        ctx.drawImage(imagem, x, y, pw, ph, x, y, pw, ph);
      });
  }, [imagem, erros, revelada, semente]);

  function mover(event) {
    const r = event.currentTarget.getBoundingClientRect();
    setZoom(`${((event.clientX - r.left) / r.width) * 100}% ${((event.clientY - r.top) / r.height) * 100}%`);
  }

  return (
    <div
      className="capa"
      onPointerDown={mover}
      onPointerMove={mover}
      onPointerLeave={() => setZoom(null)}
      onPointerUp={(e) => e.pointerType !== "mouse" && setZoom(null)}
      onPointerCancel={() => setZoom(null)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <canvas
        ref={tela}
        aria-label="Capa do jogo"
        style={{
          visibility: oculta ? "hidden" : "visible",
          transform: zoom ? "scale(2.2)" : "none",
          transformOrigin: zoom ?? "center"
        }}
      />
    </div>
  );
}
