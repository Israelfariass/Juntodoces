-- Libera para o site público a leitura da taxa por bairro e da chave Pix (o cliente precisa ver os dois).
drop policy "config publica" on public.settings;
create policy "config publica" on public.settings
  for select to anon, authenticated
  using (key in ('loja_nome', 'loja_whatsapp', 'loja_modo', 'horarios',
                 'taxa_entrega_cents', 'pedido_minimo_cents', 'tempo_min', 'tempo_max',
                 'bairros', 'pix'));
