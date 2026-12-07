# Plano de resposta e notificação de incidentes de segurança

Versão 07/12/2026 · Responsável: Encarregado de dados (DPO) + administrador técnico. Revisar a cada 12 meses ou após qualquer incidente.

## 1. O que conta como incidente
Acesso não autorizado, vazamento, perda, alteração ou indisponibilidade de dados pessoais ou de arquivos à venda. Exemplos: chave secreta exposta, conta admin invadida, PDF original vazado, pedido liberado sem pagamento, falha de RLS.

## 2. Primeiras 24 horas — conter
1. **Registrar** no "registro de incidentes" (data/hora, quem detectou, o que se sabe). Não apagar logs.
2. **Chaves:** se houver suspeita, gire imediatamente no painel do Supabase (API Keys → revogar a `sb_secret_` e criar outra), no Mercado Pago (token e segredo do webhook) e os segredos da Edge Function (`IP_HASH_SALT`). Atualize a hospedagem e refaça o deploy.
3. **Contas:** remova o papel admin suspeito (`delete from public.user_roles where user_id = ...`), encerre sessões (Authentication → usuário → Sign out) e exija novo MFA.
4. **Arquivos:** se um PDF vazou, a marca d'água identifica o comprador (`stamped/{usuário}/...`); revogue o acesso com `revoke_order_access` e guarde a evidência.
5. **Evidências:** exporte `audit_logs`, logs de Auth, Edge Functions e da hospedagem do período.

## 3. Até 72 horas — avaliar
- Quais dados, de quantos titulares, por quanto tempo, se estavam protegidos (hash, criptografia) e se há **risco ou dano relevante** (dados financeiros, de autenticação, de crianças, em larga escala).

## 4. Notificar (LGPD art. 48 + Resolução CD/ANPD nº 15/2024)
- Havendo risco ou dano relevante: comunicar a **ANPD em até 3 dias úteis** do conhecimento (formulário no site gov.br/anpd) e os **titulares afetados** no mesmo prazo, em linguagem simples, com: o que aconteceu, dados envolvidos, riscos, medidas tomadas e recomendadas, contato do Encarregado.
- Comunicar também o Mercado Pago (se envolver pagamentos) e os demais operadores afetados.
- Guardar o registro do incidente por no mínimo 5 anos, mesmo sem notificação.

## 5. Depois — aprender
Causa raiz, correção com teste automatizado, atualização deste plano e da auditoria (`AUDITORIA-40-ITENS.md`).

## Contatos
- Encarregado: `NEXT_PUBLIC_DPO_EMAIL` (definir) · Suporte Supabase: painel → Support · Mercado Pago: central do desenvolvedor.
