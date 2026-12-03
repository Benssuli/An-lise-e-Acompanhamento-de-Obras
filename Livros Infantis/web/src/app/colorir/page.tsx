import type { Metadata } from "next";
import { ColoringCanvas } from "./coloring-canvas";

export const metadata: Metadata = {
  title: "Modo Colorir",
  description: "Teste as cores no tablet antes de imprimir. Tudo fica só no seu aparelho.",
};

export default function Page() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">🎨 Modo Colorir</h1>
      <p className="text-sm text-gray-600">
        Escolha as cores e pinte com o dedo ou o mouse. Nada é enviado para a internet: o desenho fica só neste aparelho.
      </p>
      <ColoringCanvas />
    </div>
  );
}
