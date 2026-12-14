/**
 * SoQuemAtende — Painel e Configuração da cantina só para o cargo `cantina` e
 * o super_admin (decisão do Cleber, 14/12/2026). O menu já esconde; isto cobre
 * quem digita o endereço. Ver `atendeCantina` em `lib/cantinaLiberacao.ts`.
 */
import { ChefHat } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { atendeCantina } from '@/lib/cantinaLiberacao';

export function SoQuemAtende({ children }: { children: React.ReactNode }) {
  const { perfil } = useAuth();
  if (atendeCantina(perfil?.perfil)) return <>{children}</>;
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-6 py-24 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <ChefHat className="h-7 w-7" />
      </span>
      <h1 className="text-xl font-bold">Só para quem atende a cantina</h1>
      <p className="text-sm text-muted-foreground">Esta tela é do perfil da cantina.</p>
    </div>
  );
}
