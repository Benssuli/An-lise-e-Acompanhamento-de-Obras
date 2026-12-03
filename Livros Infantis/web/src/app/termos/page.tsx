import type { Metadata } from "next";
import Link from "next/link";
import { LegalDraftNotice } from "@/components/legal-draft";
import { COMPANY } from "@/lib/company";
import { TERMS_VERSION } from "@/lib/legal";

export const metadata: Metadata = { title: "Termos de Uso e Venda" };

export default function Termos() {
  const v = TERMS_VERSION.split("-").reverse().join("/");
  return (
    <article className="prose-sm mx-auto max-w-3xl space-y-4 [&_h2]:mt-6 [&_h2]:text-lg [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc">
      <h1 className="text-2xl font-bold">Termos de Uso e Venda</h1>
      <p className="text-sm text-gray-500">Versão de {v}</p>
      <LegalDraftNotice />

      <h2>1. Quem somos</h2>
      <p>{COMPANY.name}, CNPJ {COMPANY.cnpj}, com sede em {COMPANY.address}. Atendimento: {COMPANY.email}.</p>

      <h2>2. Conta</h2>
      <ul>
        <li>A conta é pessoal e deve ser criada por maior de 18 anos. Crianças usam o site acompanhadas de um responsável.</li>
        <li>Você é responsável por manter sua senha em sigilo. Recomendamos ativar a verificação em duas etapas.</li>
      </ul>

      <h2>3. Produtos e preços</h2>
      <ul>
        <li>Vendemos livros de colorir em PDF (digital) e impressos (físico). Cada página de produto informa formato, nº de páginas, tamanho do papel e faixa etária.</li>
        <li>Os preços são em reais (R$) e já incluem impostos. Antes do pagamento mostramos o total final, com desconto e frete separados. Não há taxas escondidas nem cobrança recorrente.</li>
        <li>Cupons têm regras próprias (validade, valor mínimo, limite de uso) informadas ao aplicar.</li>
      </ul>

      <h2>4. Pagamento</h2>
      <p>O pagamento é processado pelo Mercado Pago (Pix ou cartão). Não armazenamos dados de cartão. O pedido só é liberado depois da confirmação do pagamento pelo Mercado Pago.</p>

      <h2>5. Licença de uso do PDF</h2>
      <ul>
        <li>Ao comprar um PDF você recebe uma licença pessoal, não exclusiva e intransferível para baixar e imprimir as páginas quantas vezes quiser <strong>para uso da sua família ou da sala de aula em que você leciona</strong>.</li>
        <li>É proibido revender, redistribuir, compartilhar o arquivo, publicá-lo na internet ou usá-lo comercialmente.</li>
        <li>Cada arquivo é identificado com dados do comprador. Em caso de distribuição indevida, a conta pode ser suspensa e o acesso aos arquivos revogado, sem prejuízo das medidas legais (Lei 9.610/1998).</li>
        <li>O link de download vale por poucos segundos e há limite de downloads por hora, para proteger a sua compra.</li>
      </ul>

      <h2>6. Entrega</h2>
      <ul>
        <li><strong>Digital:</strong> disponível em &quot;Minha biblioteca&quot; logo após a confirmação do pagamento.</li>
        <li><strong>Físico:</strong> enviado ao endereço informado. O prazo e o código de rastreio aparecem na página do pedido.</li>
      </ul>

      <h2>7. Arrependimento, trocas e reembolso</h2>
      <ul>
        <li><strong>Livro físico:</strong> você pode desistir em até 7 dias a contar do recebimento (CDC, art. 49), com devolução integral dos valores pagos, inclusive frete. Produto com defeito: troca ou reembolso conforme o CDC (art. 18).</li>
        <li><strong>PDF:</strong> você pode desistir em até 7 dias da compra. Se o arquivo ainda não tiver sido baixado, o reembolso é integral. [Advogado: definir a regra para arquivo já baixado — conteúdo digital consumido imediatamente.]</li>
        <li>Como pedir: escreva para {COMPANY.email} com o número do pedido. O estorno é feito pelo mesmo meio de pagamento. Após o reembolso, o acesso ao PDF é revogado.</li>
      </ul>

      <h2>8. Modo Colorir</h2>
      <p>A ferramenta de pintura funciona só no seu aparelho: os desenhos não são enviados nem guardados por nós.</p>

      <h2>9. Conteúdo gerado com IA</h2>
      <p>[Preencher: se alguma ilustração for criada ou auxiliada por inteligência artificial, informe aqui e na página do produto.]</p>

      <h2>10. Privacidade</h2>
      <p>O tratamento de dados pessoais segue a nossa <Link href="/privacidade" className="text-brand underline">Política de Privacidade</Link>.</p>

      <h2>11. Alterações e foro</h2>
      <p>Podemos atualizar estes termos; mudanças relevantes exigirão novo aceite. Fica eleito o foro do domicílio do consumidor.</p>
    </article>
  );
}
