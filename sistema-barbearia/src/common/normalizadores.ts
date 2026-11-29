export function trimTexto(valor: unknown): unknown {
  return typeof valor === 'string' ? valor.trim() : valor;
}

export function normalizarDigitos(valor: unknown): unknown {
  if (typeof valor !== 'string') {
    return valor;
  }
  const limpo = valor.replace(/\D/g, '');
  return limpo.length === 0 ? undefined : limpo;
}

export function normalizarCnpj(valor: unknown): unknown {
  return typeof valor === 'string'
    ? valor.replace(/[./\s-]/g, '').toUpperCase()
    : valor;
}
