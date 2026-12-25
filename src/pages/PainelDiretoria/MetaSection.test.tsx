import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { formatBRL } from '@/lib/money';
import { metaNaUnidade } from '@/lib/unidadeValor';
import { MetaSection } from './MetaSection';

const base = {
  meta: { meta_valor: 100_000 }, percMeta: 80, valorHOMes: 20_000, valorRecebidoMes: 80_000,
  valorCorenMes: 0, valorCofenMes: 0, mesNome: 'dezembro',
};

it('em H.O., a meta e a projeção estão na mesma unidade', () => {
  const alvo = metaNaUnidade(100_000, 'ho')!;
  const { container } = render(<MetaSection {...base} isPP projecaoMes={alvo + 1} />);
  expect(container.textContent).toContain(`Meta: ${formatBRL(alvo)}`);
  expect(container.textContent).toContain('Projeção H.O. indica atingimento da meta');
});

it('fora da regra Cofen, a meta continua bruta', () => {
  const { container } = render(<MetaSection {...base} isPP={false} projecaoMes={50_000} />);
  expect(container.textContent).toContain(`Meta: ${formatBRL(100_000)}`);
  expect(container.textContent).toContain('50% da meta');
});
