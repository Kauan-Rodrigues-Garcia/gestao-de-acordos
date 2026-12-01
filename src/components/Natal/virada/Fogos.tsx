/**
 * Os fogos do céu da virada, no fundo do Dashboard (atrás do conteúdo, nos
 * vãos — como a neve). Seis estouros em pontos e tempos fixos, cada um uma
 * caixa só: um anel de faíscas desenhado em CSS que cresce e some (`transform`
 * e `opacity`), mais o rastro que sobe antes dele. Ciclos longos e
 * desencontrados: quase sempre o céu está quieto, e de vez em quando estoura um.
 */
const FOGOS: readonly { x: number; y: number; tam: number; cor: string; ciclo: number; atraso: number }[] = [
  { x: 12, y: 16, tam: 120, cor: '#FFD54F', ciclo: 11, atraso: 0.5 },
  { x: 78, y: 12, tam: 150, cor: '#FF6B9A', ciclo: 13, atraso: 4.2 },
  { x: 46, y: 24, tam: 100, cor: '#6BD3FF', ciclo: 12, atraso: 7.8 },
  { x: 90, y: 34, tam: 110, cor: '#C59BFF', ciclo: 15, atraso: 2.4 },
  { x: 28, y: 40, tam: 90, cor: '#9CFF8A', ciclo: 14, atraso: 10.1 },
  { x: 62, y: 8, tam: 130, cor: '#FF9F43', ciclo: 17, atraso: 13.3 },
];

export function FogosDaVirada() {
  return (
    <div className="vr-fogos">
      {FOGOS.map((f, i) => {
        const tempo = { animationDuration: `${f.ciclo}s`, animationDelay: `${-f.ciclo + f.atraso}s` };
        return (
          <div key={i} className="vr-fogo" style={{ left: `${f.x}%`, top: `${f.y}%`, ['--cor' as string]: f.cor }}>
            <span className="vr-fogo-rastro" style={tempo} />
            <span className="vr-fogo-anel" style={{ ...tempo, width: f.tam, height: f.tam, marginLeft: -f.tam / 2, marginTop: -f.tam / 2 }} />
            <span className="vr-fogo-anel miolo" style={{ ...tempo, width: f.tam * 0.55, height: f.tam * 0.55, marginLeft: -f.tam * 0.275, marginTop: -f.tam * 0.275 }} />
          </div>
        );
      })}
    </div>
  );
}
