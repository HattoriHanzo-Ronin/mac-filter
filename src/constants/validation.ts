const VALIDATION_MESSAGES = Object.freeze({
    INVALID_FORMAT: "Formato incorrecto",
    REQUIRED: "Requerido",
    MAX_INTERFACE_LENGTH: "Longitud máxima, 4 caracteres"
} as const);

const VALIDATION_PATTERNS = Object.freeze({
    NAME_OR_TYPE: /^[A-Za-zÁÉÍÓÚáéíóúÑñ0-9 ]+$/,
    MAC: /^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$/,
    INTERFACE: /^[A-Za-z]+$/,
    IP: /^((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/
} as const);

export { VALIDATION_MESSAGES, VALIDATION_PATTERNS };
