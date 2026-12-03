import type { Metadata } from "next";
import { LegalDraftNotice } from "@/components/legal-draft";
import { COMPANY } from "@/lib/company";
import { PRIVACY_VERSION } from "@/lib/legal";

export const metadata: Metadata = { title: "Política de Privacidade e Cookies" };

const rows: [string, string, string, string][] = [
  ["Nome, e-mail, senha (hash)", "Criar e manter sua conta", "Execução de contrato (art. 7º, V)", "Enquanto a conta existir"],
  ["Pedidos, valores, itens", "Vender, entregar, emitir nota e cumprir obrigações fiscais", "Execução de contrato e obrigação legal (art. 7º, II e V)", "5 anos após a compra (legislação fiscal)"],
  ["Endereço e telefone", "Entregar livros físicos", "Execução de contrato", "Junto com o pedido"],
  ["Registros de download (IP com hash, navegador)", "Proteger os arquivos contra uso indevido e limitar abusos", "Legítimo interesse (art. 7º, IX)", "12 meses"],
  ["Registros de acesso", "Segurança e cumprimento do Marco Civil (art. 15)", "Obrigação legal", "6 meses"],
  ["E-mail para novidades", "Enviar promoções (só se você aceitar)", "Consentimento (art. 7º, I)", "Até você retirar o consentimento"],
  ["Histórico de aceites", "Comprovar consentimento e versão dos termos", "Obrigação legal / exercício de direitos", "Enquanto a conta existir"],
];

export default function Privacidade() {
  const v = PRIVACY_VERSION.split("-").reverse().join("/");
  return (
    <article className="mx-auto max-w-3xl space-y-4 text-sm [&_h2]:mt-6 [&_h2]:text-lg [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc">
      <h1 className="text-2xl font-bold">Política de Privacidade e Cookies</h1>
      <p className="text-gray-500">Versão de {v}</p>
      <LegalDraftNotice />

      <h2>1. Controlador e Encarregado</h2>
      <p>Controlador: {COMPANY.name}, CNPJ {COMPANY.cnpj}, {COMPANY.address}.</p>
      <p>Encarregado (DPO): {COMPANY.dpoName} — {COMPANY.dpoEmail}.</p>

      <h2>2. Quais dados, para quê, com que base e por quanto tempo</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead><tr className="text-gray-500"><th>Dado</th><th>Finalidade</th><th>Base legal (LGPD)</th><th>Retenção</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r[0]} className="border-t align-top">{r.map((c) => <td key={c} className="py-1 pr-2">{c}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <p>Coletamos só o necessário. Não coletamos dados de crianças: a conta é do responsável adulto, e o Modo Colorir não envia nada para a internet.</p>

      <h2>3. Com quem compartilhamos (operadores)</h2>
      <ul>
        <li><strong>Supabase</strong> — hospedagem do banco de dados, autenticação e arquivos.</li>
        <li><strong>Mercado Pago</strong> — processamento do pagamento (recebe os dados necessários à cobrança).</li>
        <li><strong>[Hospedagem do site]</strong> — servidores da aplicação.</li>
        <li><strong>[Transportadora/Correios]</strong> — entrega de livros físicos (nome e endereço).</li>
        <li><strong>[Provedor de e-mail]</strong> — envio de e-mails de conta e pedido.</li>
      </ul>
      <p>Alguns desses fornecedores podem tratar dados fora do Brasil, com as salvaguardas do art. 33 da LGPD. Não vendemos dados pessoais.</p>

      <h2>4. Seus direitos (art. 18)</h2>
      <ul>
        <li>Confirmar e acessar seus dados, corrigir, e <strong>baixar uma cópia</strong> em &quot;Minha conta&quot; → &quot;Exportar meus dados&quot;.</li>
        <li><strong>Excluir a conta</strong> em &quot;Minha conta&quot;. Dados de pedidos que a lei obriga a guardar são mantidos de forma anonimizada.</li>
        <li>Retirar o consentimento de marketing a qualquer momento em &quot;Minha conta&quot;.</li>
        <li>Para os demais direitos (informação sobre compartilhamento, oposição, revisão), escreva para {COMPANY.dpoEmail}. Respondemos em até 15 dias.</li>
        <li>Você também pode reclamar à ANPD (gov.br/anpd).</li>
      </ul>

      <h2>5. Segurança</h2>
      <p>Conexão criptografada (HTTPS), senhas armazenadas apenas como hash, controle de acesso por usuário no banco de dados, verificação em duas etapas para administradores, links de download temporários e registro de auditoria. Em caso de incidente de segurança que possa causar risco relevante, avisaremos você e a ANPD (art. 48).</p>

      <h2>6. Cookies e armazenamento local</h2>
      <ul>
        <li><strong>Essenciais (sem necessidade de consentimento):</strong> cookies de sessão do login (Supabase Auth) e proteção contra robôs (Cloudflare Turnstile, se ativo).</li>
        <li><strong>Armazenamento local:</strong> o carrinho fica salvo no seu navegador (não é enviado até você finalizar a compra).</li>
        <li><strong>Não usamos</strong> cookies de publicidade nem de rastreamento de terceiros. Se isso mudar, pediremos seu consentimento antes.</li>
      </ul>

      <h2>7. Alterações</h2>
      <p>Mudanças relevantes desta política exigirão novo aceite no próximo acesso.</p>
    </article>
  );
}
