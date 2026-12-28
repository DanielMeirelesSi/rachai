import { Link } from 'wouter';

export function NotFound({ message }: { message: string }) {
  return (
    <>
      <header className="top torn">
        <h1>Ih, não rolou</h1>
      </header>
      <main className="main">
        <p>{message}</p>
        <Link href="/" className="button">Ir para o início</Link>
      </main>
    </>
  );
}
