import Dashboard from "./_components/Dashboard";

export default function Home() {
  return (
    <>
      <h1 style={{ fontSize: 24, marginBottom: 4 }}>Nosso Desafio</h1>
      <p style={{ color: "#777", marginTop: 0, fontSize: 14 }}>
        A streak só avança se os dois baterem o dia.
      </p>
      <Dashboard />
    </>
  );
}
