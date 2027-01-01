// Las letras de AXIOM en la vista previa del navegador: aquí sí se cargan al abrir. Son los mismos archivos del teléfono.
// Si no cargan, la vista previa sigue con la letra del sistema: nunca se queda en blanco.
import { useFonts } from "expo-font";

export function useLetras(): boolean {
  const [listas, error] = useFonts({
    "Figtree-Regular": require("../assets/fuentes/Figtree-Regular.ttf"),
    "Figtree-SemiBold": require("../assets/fuentes/Figtree-SemiBold.ttf"),
    "Figtree-Bold": require("../assets/fuentes/Figtree-Bold.ttf"),
    "BricolageGrotesque-SemiBold": require("../assets/fuentes/BricolageGrotesque-SemiBold.ttf"),
    "BricolageGrotesque-Bold": require("../assets/fuentes/BricolageGrotesque-Bold.ttf"),
  });
  return listas || !!error;
}
