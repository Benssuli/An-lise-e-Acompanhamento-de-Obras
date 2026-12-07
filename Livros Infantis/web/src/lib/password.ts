import { z } from "zod";

// Regra única de senha (cadastro e troca). O Supabase Auth deve ter o mesmo mínimo
// e "leaked password protection" ligado no painel.
export const passwordSchema = z
  .string()
  .min(10, "A senha precisa de pelo menos 10 caracteres")
  .max(72, "Senha longa demais")
  .regex(/[A-Za-z]/, "Use letras e números")
  .regex(/[0-9]/, "Use letras e números");
