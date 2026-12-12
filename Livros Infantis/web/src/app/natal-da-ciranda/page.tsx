import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getProductBySlug } from "@/lib/catalog";
import { formatBRL } from "@/lib/format";
import turma from "../../../public/marca/turma-dupla.jpg";

export const metadata: Metadata = {
  title: "Natal da Ciranda — 30 desenhos de Natal para colorir",
  description:
    "Livro de colorir de Natal em PDF: 30 desenhos para crianças de 3 a 8 anos. Compre, baixe na hora e imprima em casa quantas vezes quiser.",
  alternates: { canonical: "/natal-da-ciranda" },
  openGraph: {
    title: "Natal da Ciranda — 30 desenhos de Natal para colorir",
    description: "PDF para imprimir em casa. Download na hora. Para crianças de 3 a 8 anos.",
    url: "/natal-da-ciranda",
  },
};

// Slugs que devem ser usados ao cadastrar os produtos em /admin.
// Enquanto um produto não existir (ou estiver inativo), a oferta aparece como "em breve"
// com o preço planejado; quando existir, preço e link vêm do banco.
const OFERTAS = [
  {
    slug: "natal-da-ciranda",
    nome: "Natal da Ciranda",
    detalhe: "30 desenhos de Natal · 3 a 8 anos",
    precoPlano: 1490,
    dePlano: null as number | null,
    destaque: false,
  },
  {
    slug: "kit-duplo-natal-fazenda",
    nome: "Kit Duplo",
    detalhe: "Natal da Ciranda + Bichinhos da Fazenda · 60 desenhos",
    precoPlano: 2490,
    dePlano: 2980 as number | null,
    destaque: true,
  },
  {
    slug: "bichinhos-da-fazenda",
    nome: "Bichinhos da Fazenda",
    detalhe: "30 desenhos de animais da fazenda · 3 a 6 anos",
    precoPlano: 1490,
    dePlano: null as number | null,
    destaque: false,
  },
];

async function carregarOferta(o: (typeof OFERTAS)[number]) {
  const produto = await getProductBySlug(o.slug);
  const digital = produto?.product_variants.find((v) => v.format === "digital" && v.is_active);
  return {
    ...o,
    disponivel: Boolean(produto && digital),
    href: `/livros/${o.slug}`,
    preco: digital?.price_cents ?? o.precoPlano,
    de: digital ? digital.compare_at_price_cents : o.dePlano,
  };
}

const CONTEUDO = [
  { icone: "🎨", titulo: "Capa com a turma da Ciranda", texto: "A dupla que acompanha a criança em todo o livro." },
  { icone: "✍️", titulo: "“Este livro pertence a…”", texto: "Uma página para a criança escrever o próprio nome." },
  { icone: "🎄", titulo: "30 desenhos de Natal", texto: "Cada um com uma frase curtinha para ler junto." },
  { icone: "✏️", titulo: "2 páginas de pontilhado", texto: "Para treinar o traço brincando." },
  { icone: "🏅", titulo: "Certificado de Artista", texto: "“Artista Ciranda Cores” para entregar no fim." },
  { icone: "🖨️", titulo: "34 páginas em A4", texto: "Fundo branco e margem de 1 cm: imprime certinho em casa." },
];

const PASSOS = [
  { n: "1", titulo: "Compre", texto: "Pague com Pix ou cartão em poucos cliques." },
  { n: "2", titulo: "Baixe o PDF", texto: "O livro fica na sua biblioteca na hora, para baixar quando quiser." },
  { n: "3", titulo: "Imprima e pinte", texto: "Imprima quantas vezes precisar, para os irmãos ou a turma toda." },
];

const PERGUNTAS = [
  {
    p: "Recebo um livro impresso?",
    r: "Não. É um arquivo PDF para você imprimir em casa, na papelaria ou na escola. Você recebe o acesso logo após a confirmação do pagamento.",
  },
  {
    p: "Posso imprimir mais de uma vez?",
    r: "Pode, quantas vezes quiser, para uso da sua família ou da sala de aula em que você leciona. Só não é permitido revender nem compartilhar o arquivo.",
  },
  {
    p: "Que papel e impressora preciso?",
    r: "Qualquer impressora comum e papel A4. Os traços são grossos (3 a 4 mm) e os contornos são fechados, então funciona bem até em impressora preto e branco simples.",
  },
  {
    p: "Para qual idade é indicado?",
    r: "O Natal da Ciranda é para crianças de 3 a 8 anos. O Bichinhos da Fazenda é para 3 a 6 anos, com desenhos ainda mais simples.",
  },
  {
    p: "E se eu me arrepender?",
    r: "Você pode desistir em até 7 dias da compra. As regras completas de reembolso estão nos Termos de uso.",
  },
  {
    p: "Os desenhos são feitos com inteligência artificial?",
    r: "Usamos ferramentas de IA como apoio na criação, e cada desenho é revisado à mão: traço, contornos fechados e se combina com a idade indicada.",
  },
];

function PrecoBloco({ preco, de }: { preco: number; de: number | null }) {
  return (
    <p className="mt-3">
      {de && de > preco && <span className="mr-2 text-sm text-gray-500 line-through">{formatBRL(de)}</span>}
      <span className="font-display text-3xl font-bold text-gray-900">{formatBRL(preco)}</span>
    </p>
  );
}

export default async function Page() {
  const ofertas = await Promise.all(OFERTAS.map(carregarOferta));
  const principal = ofertas[0];
  const ctaPrincipal = principal.disponivel ? principal.href : "#ofertas";

  return (
    <div className="space-y-14">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-rose-100 via-amber-50 to-emerald-100 p-6 sm:p-10">
        <div className="flex flex-col items-center gap-8 sm:flex-row">
          <div className="flex-1">
            <p className="inline-block rounded-full bg-white/80 px-3 py-1 text-xs font-bold uppercase tracking-wide text-brand">
              🎄 Lançamento de Natal
            </p>
            <h1 className="mt-3 text-4xl font-bold leading-tight sm:text-5xl">Natal da Ciranda</h1>
            <p className="mt-3 max-w-xl text-lg text-gray-700">
              30 desenhos de Natal para colorir. Compre, baixe o PDF e imprima em casa ainda hoje.
            </p>
            <ul className="mt-4 flex flex-wrap gap-2 text-sm">
              {["30 desenhos", "3 a 8 anos", "PDF A4", "Download na hora"].map((t) => (
                <li key={t} className="rounded-full bg-white px-3 py-1 font-semibold text-gray-700 shadow-sm">
                  {t}
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link href={ctaPrincipal} className="btn-primary px-7 py-3 text-base">
                Quero o Natal da Ciranda · {formatBRL(principal.preco)}
              </Link>
              <a href="#conteudo" className="btn-secondary">
                Ver o que vem dentro
              </a>
            </div>
          </div>
          <Image
            src={turma}
            alt="Duas crianças sorrindo, com tinta no rosto, segurando pincel e giz de cera"
            priority
            className="w-56 shrink-0 rotate-2 rounded-3xl shadow-lg ring-4 ring-white sm:w-72"
            sizes="(min-width: 640px) 288px, 224px"
          />
        </div>
      </section>

      {/* O que vem no PDF */}
      <section id="conteudo" className="scroll-mt-20">
        <h2 className="text-center text-3xl font-bold">O que vem no PDF</h2>
        <p className="mx-auto mt-2 max-w-xl text-center text-gray-600">Um livrinho completo, pensado para a criança pintar do começo ao fim.</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CONTEUDO.map((c) => (
            <div key={c.titulo} className="card flex gap-3">
              <span className="text-3xl" aria-hidden>
                {c.icone}
              </span>
              <div>
                <h3 className="font-bold">{c.titulo}</h3>
                <p className="text-sm text-gray-600">{c.texto}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Como funciona */}
      <section className="rounded-3xl bg-white p-6 shadow-sm sm:p-10">
        <h2 className="text-center text-3xl font-bold">Como funciona</h2>
        <ol className="mt-6 grid gap-6 sm:grid-cols-3">
          {PASSOS.map((s) => (
            <li key={s.n} className="text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-sun font-display text-xl font-bold text-gray-900">
                {s.n}
              </span>
              <h3 className="mt-3 text-lg font-bold">{s.titulo}</h3>
              <p className="text-sm text-gray-600">{s.texto}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Ofertas */}
      <section id="ofertas" className="scroll-mt-20">
        <h2 className="text-center text-3xl font-bold">Escolha o seu</h2>
        <div className="mt-6 grid items-stretch gap-4 md:grid-cols-3">
          {ofertas.map((o) => (
            <div
              key={o.slug}
              className={`card relative flex flex-col text-center ${o.destaque ? "border-2 border-brand md:-my-2 md:py-7" : ""}`}
            >
              {o.destaque && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-brand px-3 py-1 text-xs font-bold text-white">
                  Mais vantajoso
                </span>
              )}
              <h3 className="text-xl font-bold">{o.nome}</h3>
              <p className="mt-1 text-sm text-gray-600">{o.detalhe}</p>
              <PrecoBloco preco={o.preco} de={o.de} />
              {o.de && o.de > o.preco && (
                <p className="text-sm font-semibold text-green-700">Economize {formatBRL(o.de - o.preco)}</p>
              )}
              <div className="mt-auto pt-5">
                {o.disponivel ? (
                  <Link href={o.href} className={`${o.destaque ? "btn-primary" : "btn-secondary"} w-full`}>
                    Comprar agora
                  </Link>
                ) : (
                  <span className="btn-secondary w-full cursor-default opacity-70" aria-disabled="true">
                    Disponível em breve
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-4 text-center text-sm text-gray-600">
          ☀️ Em 26/12 chega o <strong>Kit Férias</strong>: 4 livros e 120 desenhos (Natal, Fazenda, Fundo do Mar e Dinossauros).
        </p>
      </section>

      {/* Cupom */}
      <section className="rounded-3xl bg-gradient-to-r from-amber-200 to-rose-200 p-6 text-center sm:p-8">
        <p className="text-sm font-bold uppercase tracking-wide text-gray-700">Presente de lançamento</p>
        <p className="mt-2 text-2xl font-bold sm:text-3xl">
          20% de desconto com o cupom{" "}
          <span className="inline-block rounded-xl border-2 border-dashed border-gray-800 bg-white px-3 py-1 font-display tracking-wider">
            CIRANDA20
          </span>
        </p>
        <p className="mt-2 text-sm text-gray-700">Válido até 31/12/2026, uma vez por cliente. É professora? Use PROFESSORA15.</p>
      </section>

      {/* Para pais e professoras */}
      <section className="grid items-center gap-6 sm:grid-cols-2">
        <div>
          <h2 className="text-3xl font-bold">Feito para mãos pequenas</h2>
          <p className="mt-2 text-gray-600">Cada desenho segue as mesmas regras, para a criança pintar sem frustração:</p>
        </div>
        <ul className="space-y-2">
          {[
            "Contornos fechados: a cor não “vaza”.",
            "Traço grosso, de 3 a 4 mm, fácil de ver e de respeitar.",
            "Fundo branco: economiza tinta da impressora.",
            "Margem de 1 cm: nada é cortado na impressão.",
          ].map((t) => (
            <li key={t} className="flex gap-2 rounded-xl bg-white p-3 shadow-sm">
              <span aria-hidden>✅</span>
              <span>{t}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Perguntas */}
      <section>
        <h2 className="text-center text-3xl font-bold">Perguntas frequentes</h2>
        <div className="mx-auto mt-6 max-w-3xl space-y-3">
          {PERGUNTAS.map((q) => (
            <details key={q.p} className="card group">
              <summary className="cursor-pointer list-none font-bold marker:hidden">
                <span className="mr-2 inline-block transition group-open:rotate-90" aria-hidden>
                  ▸
                </span>
                {q.p}
              </summary>
              <p className="mt-2 text-gray-700">{q.r}</p>
            </details>
          ))}
          <p className="text-center text-sm text-gray-600">
            Ainda com dúvida? Leia os <Link href="/termos" className="text-brand underline">Termos de uso</Link>.
          </p>
        </div>
      </section>

      {/* CTA final */}
      <section className="rounded-3xl bg-brand p-8 text-center text-white">
        <h2 className="text-3xl font-bold">Um Natal mais colorido começa hoje</h2>
        <p className="mt-2 text-white/90">Baixe agora e deixe a criançada pintar ainda hoje.</p>
        <Link href={ctaPrincipal} className="mt-5 inline-flex rounded-full bg-white px-7 py-3 font-bold text-brand transition hover:bg-amber-50">
          Quero o Natal da Ciranda · {formatBRL(principal.preco)}
        </Link>
      </section>
    </div>
  );
}
