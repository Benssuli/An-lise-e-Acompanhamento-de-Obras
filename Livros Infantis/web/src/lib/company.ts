// Identificação do fornecedor (Decreto 7.962/2013, art. 2º, e CDC). Preencha no .env;
// enquanto faltar algum dado o site mostra "[a preencher]" para não esconder a lacuna.
const v = (x: string | undefined) => (x && x.trim() ? x.trim() : "[a preencher]");

export const COMPANY = {
  name: v(process.env.NEXT_PUBLIC_COMPANY_NAME),
  cnpj: v(process.env.NEXT_PUBLIC_COMPANY_CNPJ),
  address: v(process.env.NEXT_PUBLIC_COMPANY_ADDRESS),
  email: v(process.env.NEXT_PUBLIC_CONTACT_EMAIL),
  dpoName: v(process.env.NEXT_PUBLIC_DPO_NAME),
  dpoEmail: v(process.env.NEXT_PUBLIC_DPO_EMAIL),
};
