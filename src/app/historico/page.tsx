import Historico from "../_components/Historico";

export const metadata = { title: "Nossos recordes — Nosso Desafio" };

export default function Page() {
  return (
    <>
      <a href="/" style={{ fontSize: 13, color: "#e11d48" }}>← voltar</a>
      <h1 style={{ fontSize: 22, marginBottom: 4 }}>Nossos recordes</h1>
      <Historico />
    </>
  );
}
