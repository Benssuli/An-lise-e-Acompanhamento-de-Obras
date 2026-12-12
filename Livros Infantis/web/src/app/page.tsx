import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ProductCard } from "@/components/product-card";
import { listCategories, listProducts } from "@/lib/catalog";
import turma from "../../public/marca/turma-dupla.jpg";

export const metadata: Metadata = { alternates: { canonical: "/" } };

function str(v: string | string[] | undefined, max = 100): string | undefined {
  return typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined;
}

export default async function Home({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const idadeRaw = str(sp.idade, 2);
  const idade = idadeRaw && /^\d{1,2}$/.test(idadeRaw) ? Number(idadeRaw) : undefined;
  const filters = {
    q: str(sp.q),
    categoria: str(sp.categoria, 60),
    idade,
    dificuldade: str(sp.dificuldade, 10),
    combos: sp.combos === "1",
  };
  const [categories, products] = await Promise.all([listCategories(), listProducts(filters)]);

  return (
    <div className="space-y-8">
      {sp.conta === "excluida" && (
        <p className="rounded-xl bg-green-50 p-3 text-sm text-green-800">Sua conta foi excluída. Obrigado por ter usado a loja.</p>
      )}
      <section className="flex flex-col items-center gap-6 overflow-hidden rounded-3xl bg-gradient-to-br from-amber-100 via-rose-100 to-sky-100 p-8 sm:flex-row sm:py-6">
        <div className="flex-1">
          <h1 className="text-3xl font-extrabold sm:text-4xl">Livrinhos de colorir para soltar a imaginação</h1>
          <p className="mt-3 max-w-2xl text-gray-700">
            Baixe o PDF e imprima em casa na hora, ou receba o livrinho impresso. Separados por idade, tema e dificuldade.
          </p>
        </div>
        <Image
          src={turma}
          alt="Duas crianças sorrindo, com tinta no rosto, segurando pincel e giz de cera"
          priority
          className="w-48 shrink-0 rounded-3xl shadow-md ring-4 ring-white sm:w-56"
          sizes="(min-width: 640px) 240px, 192px"
        />
      </section>

      <Link
        href="/natal-da-ciranda"
        className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-rose-200 transition hover:ring-brand"
      >
        <span>
          <span className="font-bold">🎄 Lançamento: Natal da Ciranda</span>
          <span className="block text-sm text-gray-600">30 desenhos de Natal para imprimir em casa</span>
        </span>
        <span className="shrink-0 font-semibold text-brand">Conhecer →</span>
      </Link>

      <form className="card grid gap-3 sm:grid-cols-5" role="search">
        <input name="q" defaultValue={filters.q} placeholder="Buscar (ex.: dinossauros)" className="input sm:col-span-2" maxLength={100} />
        <select name="categoria" defaultValue={filters.categoria ?? ""} className="input">
          <option value="">Todas as categorias</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>{c.name}</option>
          ))}
        </select>
        <select name="idade" defaultValue={idade?.toString() ?? ""} className="input">
          <option value="">Qualquer idade</option>
          {Array.from({ length: 11 }, (_, i) => i + 2).map((a) => (
            <option key={a} value={a}>{a} anos</option>
          ))}
        </select>
        <select name="dificuldade" defaultValue={filters.dificuldade ?? ""} className="input">
          <option value="">Qualquer dificuldade</option>
          <option value="facil">Fácil</option>
          <option value="medio">Médio</option>
          <option value="dificil">Difícil</option>
        </select>
        <label className="flex items-center gap-2 text-sm sm:col-span-4">
          <input type="checkbox" name="combos" value="1" defaultChecked={filters.combos} /> Só combos
        </label>
        <button className="btn-primary">Filtrar</button>
      </form>

      {products.length === 0 ? (
        <div className="card text-center text-gray-600">
          Nenhum livrinho encontrado. <Link href="/" className="text-brand underline">Limpar filtros</Link>
        </div>
      ) : (
        <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </section>
      )}
    </div>
  );
}
