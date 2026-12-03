import { Directorio } from '@/modules/citas/directorio';
import { EscenaPortada } from '@/modules/portada/escena-portada';

export default function Page() {
  return (
    <EscenaPortada>
      <Directorio />
    </EscenaPortada>
  );
}
