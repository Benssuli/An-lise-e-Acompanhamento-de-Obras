import Link from "next/link";

export const metadata = { title: "Sem conexão" };

export default function Offline() {
  return (
    <div className="mx-auto max-w-md space-y-4 py-12 text-center">
      <h1 className="text-2xl font-bold">Você está sem internet</h1>
      <p className="text-gray-600">Enquanto a conexão não volta, que tal pintar um pouco? O Modo Colorir funciona offline.</p>
      <Link href="/colorir" className="btn-primary">Abrir o Modo Colorir</Link>
    </div>
  );
}
