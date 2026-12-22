// Just enough of JSON Schema to hold a value to herdr-core's published API document
// (bridge/recorded/herdr-core-0.1.23.openrpc.json): types, properties, required, items,
// anyOf and oneOf, enum and $ref. Gives the first thing wrong with the value, or null.
const TYPE = {
  string: (value) => typeof value === 'string', boolean: (value) => typeof value === 'boolean', null: (value) => value === null,
  integer: Number.isInteger, number: Number.isFinite, array: Array.isArray,
  object: (value) => value !== null && typeof value === 'object' && !Array.isArray(value),
};

export function conforms(schema, value, root, at = 'value') {
  if (schema === true || schema === undefined) return null;
  if (schema.$ref) return conforms(schema.$ref.split('/').slice(1).reduce((node, key) => node[key], root), value, root, at);
  for (const any of [schema.anyOf, schema.oneOf]) {
    if (!any) continue;
    const wrong = any.map((option) => conforms(option, value, root, at));
    if (!wrong.includes(null)) return wrong[0];
  }
  if (schema.type && ![].concat(schema.type).some((type) => TYPE[type](value))) return `${at} is not ${[].concat(schema.type).join(' or ')}: ${JSON.stringify(value)?.slice(0, 60)}`;
  if (schema.enum && !schema.enum.includes(value)) return `${at} is not one of ${schema.enum.join(', ')}: ${JSON.stringify(value)}`;
  if (TYPE.object(value)) {
    for (const name of schema.required ?? []) if (value[name] === undefined) return `${at} has no ${name}`;
    for (const [name, inner] of Object.entries(schema.properties ?? {})) {
      const wrong = value[name] === undefined ? null : conforms(inner, value[name], root, `${at}.${name}`);
      if (wrong) return wrong;
    }
    if (TYPE.object(schema.additionalProperties)) for (const [name, inner] of Object.entries(value)) {
      const wrong = schema.properties?.[name] ? null : conforms(schema.additionalProperties, inner, root, `${at}.${name}`);
      if (wrong) return wrong;
    }
  }
  if (Array.isArray(value) && schema.items) for (let i = 0; i < value.length; i += 1) {
    const wrong = conforms(schema.items, value[i], root, `${at}[${i}]`);
    if (wrong) return wrong;
  }
  return null;
}

// What is wrong with a request to `method`, by the document's own account of its params: a
// method it does not have, a param it does not name, one it requires and did not get, or a
// value of the wrong kind.
export function requestProblem(document, method, params) {
  const known = document.methods.find((entry) => entry.name === method);
  if (!known) return `herdr-core has no method ${method}`;
  for (const name of Object.keys(params)) if (!known.params.some((param) => param.name === name)) return `${method} takes no ${name}`;
  for (const param of known.params) {
    if (params[param.name] === undefined) {
      if (param.required) return `${method} needs ${param.name}`;
      continue;
    }
    const wrong = conforms(param.schema, params[param.name], document, `${method}.${param.name}`);
    if (wrong) return wrong;
  }
  return null;
}

export function resultProblem(document, method, result) {
  return conforms(document.methods.find((entry) => entry.name === method).result.schema, result, document, `${method} result`);
}
