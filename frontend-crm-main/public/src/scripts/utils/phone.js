export function formatPhone(value = "") {
  const digits = String(value).replace(/\D/g, "").slice(0, 11);

  if (digits.length <= 2) {
    return digits ? `(${digits}` : "";
  }

  if (digits.length <= 6) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  }

  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }

  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function formatCpf(value = "") {
  const digits = String(value).replace(/\D/g, "").slice(0, 11);

  if (digits.length <= 3) {
    return digits;
  }

  if (digits.length <= 6) {
    return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  }

  if (digits.length <= 9) {
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  }

  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

export function formatCnpj(value = "") {
  const digits = String(value).replace(/\D/g, "").slice(0, 14);

  if (digits.length <= 2) {
    return digits;
  }

  if (digits.length <= 5) {
    return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  }

  if (digits.length <= 8) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
  }

  if (digits.length <= 12) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
  }

  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
}

export function attachPhoneMask(container, selector = 'input[name="telefone"]') {
  container?.querySelectorAll(selector).forEach((input) => {
    if (!(input instanceof HTMLInputElement)) {
      return;
    }

    input.inputMode = "numeric";
    input.autocomplete = "tel";
    input.maxLength = 15;

    input.addEventListener("input", () => {
      input.value = formatPhone(input.value);
    });
  });
}

export function attachCpfMask(container, selector = 'input[name="cpf"]') {
  container?.querySelectorAll(selector).forEach((input) => {
    if (!(input instanceof HTMLInputElement)) {
      return;
    }

    input.inputMode = "numeric";
    input.autocomplete = "off";
    input.maxLength = 14;

    input.addEventListener("input", () => {
      input.value = formatCpf(input.value);
    });
  });
}

export function attachCnpjMask(container, selector = 'input[name="cnpj"]') {
  container?.querySelectorAll(selector).forEach((input) => {
    if (!(input instanceof HTMLInputElement)) {
      return;
    }

    input.inputMode = "numeric";
    input.autocomplete = "off";
    input.maxLength = 18;

    input.addEventListener("input", () => {
      input.value = formatCnpj(input.value);
    });
  });
}
