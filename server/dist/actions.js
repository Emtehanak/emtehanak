// @bun
// ../node_modules/zod/v4/core/core.js
var _a;
function $constructor(name, initializer, params) {
  function init(inst, def) {
    if (!inst._zod) {
      Object.defineProperty(inst, "_zod", {
        value: {
          def,
          constr: _,
          traits: new Set
        },
        enumerable: false
      });
    }
    if (inst._zod.traits.has(name)) {
      return;
    }
    inst._zod.traits.add(name);
    initializer(inst, def);
    const proto = _.prototype;
    const keys = Object.keys(proto);
    for (let i = 0;i < keys.length; i++) {
      const k = keys[i];
      if (!(k in inst)) {
        inst[k] = proto[k].bind(inst);
      }
    }
  }
  const Parent = params?.Parent ?? Object;

  class Definition extends Parent {
  }
  Object.defineProperty(Definition, "name", { value: name });
  function _(def) {
    var _a;
    const inst = params?.Parent ? new Definition : this;
    init(inst, def);
    (_a = inst._zod).deferred ?? (_a.deferred = []);
    for (const fn of inst._zod.deferred) {
      fn();
    }
    return inst;
  }
  Object.defineProperty(_, "init", { value: init });
  Object.defineProperty(_, Symbol.hasInstance, {
    value: (inst) => {
      if (params?.Parent && inst instanceof params.Parent)
        return true;
      return inst?._zod?.traits?.has(name);
    }
  });
  Object.defineProperty(_, "name", { value: name });
  return _;
}
var $brand = Symbol("zod_brand");

class $ZodAsyncError extends Error {
  constructor() {
    super(`Encountered Promise during synchronous parse. Use .parseAsync() instead.`);
  }
}

class $ZodEncodeError extends Error {
  constructor(name) {
    super(`Encountered unidirectional transform during encode: ${name}`);
    this.name = "ZodEncodeError";
  }
}
(_a = globalThis).__zod_globalConfig ?? (_a.__zod_globalConfig = {});
var globalConfig = globalThis.__zod_globalConfig;
function config(newConfig) {
  if (newConfig)
    Object.assign(globalConfig, newConfig);
  return globalConfig;
}
// ../node_modules/zod/v4/core/util.js
function getEnumValues(entries) {
  const numericValues = Object.values(entries).filter((v) => typeof v === "number");
  const values = Object.entries(entries).filter(([k, _]) => numericValues.indexOf(+k) === -1).map(([_, v]) => v);
  return values;
}
function jsonStringifyReplacer(_, value) {
  if (typeof value === "bigint")
    return value.toString();
  return value;
}
function cached(getter) {
  const set = false;
  return {
    get value() {
      if (!set) {
        const value = getter();
        Object.defineProperty(this, "value", { value });
        return value;
      }
      throw new Error("cached value already set");
    }
  };
}
function nullish(input) {
  return input === null || input === undefined;
}
function cleanRegex(source) {
  const start = source.startsWith("^") ? 1 : 0;
  const end = source.endsWith("$") ? source.length - 1 : source.length;
  return source.slice(start, end);
}
function floatSafeRemainder(val, step) {
  const ratio = val / step;
  const roundedRatio = Math.round(ratio);
  const tolerance = Number.EPSILON * Math.max(Math.abs(ratio), 1);
  if (Math.abs(ratio - roundedRatio) < tolerance)
    return 0;
  return ratio - roundedRatio;
}
var EVALUATING = /* @__PURE__ */ Symbol("evaluating");
function defineLazy(object, key, getter) {
  let value = undefined;
  Object.defineProperty(object, key, {
    get() {
      if (value === EVALUATING) {
        return;
      }
      if (value === undefined) {
        value = EVALUATING;
        value = getter();
      }
      return value;
    },
    set(v) {
      Object.defineProperty(object, key, {
        value: v
      });
    },
    configurable: true
  });
}
function assignProp(target, prop, value) {
  Object.defineProperty(target, prop, {
    value,
    writable: true,
    enumerable: true,
    configurable: true
  });
}
function mergeDefs(...defs) {
  const mergedDescriptors = {};
  for (const def of defs) {
    const descriptors = Object.getOwnPropertyDescriptors(def);
    Object.assign(mergedDescriptors, descriptors);
  }
  return Object.defineProperties({}, mergedDescriptors);
}
function esc(str) {
  return JSON.stringify(str);
}
function slugify(input) {
  return input.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
var captureStackTrace = "captureStackTrace" in Error ? Error.captureStackTrace : (..._args) => {};
function isObject(data) {
  return typeof data === "object" && data !== null && !Array.isArray(data);
}
var allowsEval = /* @__PURE__ */ cached(() => {
  if (globalConfig.jitless) {
    return false;
  }
  if (typeof navigator !== "undefined" && navigator?.userAgent?.includes("Cloudflare")) {
    return false;
  }
  try {
    const F = Function;
    new F("");
    return true;
  } catch (_) {
    return false;
  }
});
function isPlainObject(o) {
  if (isObject(o) === false)
    return false;
  const ctor = o.constructor;
  if (ctor === undefined)
    return true;
  if (typeof ctor !== "function")
    return true;
  const prot = ctor.prototype;
  if (isObject(prot) === false)
    return false;
  if (Object.prototype.hasOwnProperty.call(prot, "isPrototypeOf") === false) {
    return false;
  }
  return true;
}
function shallowClone(o) {
  if (isPlainObject(o))
    return { ...o };
  if (Array.isArray(o))
    return [...o];
  if (o instanceof Map)
    return new Map(o);
  if (o instanceof Set)
    return new Set(o);
  return o;
}
var propertyKeyTypes = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function clone(inst, def, params) {
  const cl = new inst._zod.constr(def ?? inst._zod.def);
  if (!def || params?.parent)
    cl._zod.parent = inst;
  return cl;
}
function normalizeParams(_params) {
  const params = _params;
  if (!params)
    return {};
  if (typeof params === "string")
    return { error: () => params };
  if (params?.message !== undefined) {
    if (params?.error !== undefined)
      throw new Error("Cannot specify both `message` and `error` params");
    params.error = params.message;
  }
  delete params.message;
  if (typeof params.error === "string")
    return { ...params, error: () => params.error };
  return params;
}
function optionalKeys(shape) {
  return Object.keys(shape).filter((k) => {
    return shape[k]._zod.optin === "optional" && shape[k]._zod.optout === "optional";
  });
}
var NUMBER_FORMAT_RANGES = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-340282346638528860000000000000000000000, 340282346638528860000000000000000000000],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
};
function pick(schema, mask) {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const newShape = {};
      for (const key in mask) {
        if (!(key in currDef.shape)) {
          throw new Error(`Unrecognized key: "${key}"`);
        }
        if (!mask[key])
          continue;
        newShape[key] = currDef.shape[key];
      }
      assignProp(this, "shape", newShape);
      return newShape;
    },
    checks: []
  });
  return clone(schema, def);
}
function omit(schema, mask) {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const newShape = { ...schema._zod.def.shape };
      for (const key in mask) {
        if (!(key in currDef.shape)) {
          throw new Error(`Unrecognized key: "${key}"`);
        }
        if (!mask[key])
          continue;
        delete newShape[key];
      }
      assignProp(this, "shape", newShape);
      return newShape;
    },
    checks: []
  });
  return clone(schema, def);
}
function extend(schema, shape) {
  if (!isPlainObject(shape)) {
    throw new Error("Invalid input to extend: expected a plain object");
  }
  const checks = schema._zod.def.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    const existingShape = schema._zod.def.shape;
    for (const key in shape) {
      if (Object.getOwnPropertyDescriptor(existingShape, key) !== undefined) {
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
      }
    }
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const _shape = { ...schema._zod.def.shape, ...shape };
      assignProp(this, "shape", _shape);
      return _shape;
    }
  });
  return clone(schema, def);
}
function safeExtend(schema, shape) {
  if (!isPlainObject(shape)) {
    throw new Error("Invalid input to safeExtend: expected a plain object");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const _shape = { ...schema._zod.def.shape, ...shape };
      assignProp(this, "shape", _shape);
      return _shape;
    }
  });
  return clone(schema, def);
}
function merge(a, b) {
  if (a._zod.def.checks?.length) {
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  }
  const def = mergeDefs(a._zod.def, {
    get shape() {
      const _shape = { ...a._zod.def.shape, ...b._zod.def.shape };
      assignProp(this, "shape", _shape);
      return _shape;
    },
    get catchall() {
      return b._zod.def.catchall;
    },
    checks: b._zod.def.checks ?? []
  });
  return clone(a, def);
}
function partial(Class, schema, mask) {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(".partial() cannot be used on object schemas containing refinements");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const oldShape = schema._zod.def.shape;
      const shape = { ...oldShape };
      if (mask) {
        for (const key in mask) {
          if (!(key in oldShape)) {
            throw new Error(`Unrecognized key: "${key}"`);
          }
          if (!mask[key])
            continue;
          shape[key] = Class ? new Class({
            type: "optional",
            innerType: oldShape[key]
          }) : oldShape[key];
        }
      } else {
        for (const key in oldShape) {
          shape[key] = Class ? new Class({
            type: "optional",
            innerType: oldShape[key]
          }) : oldShape[key];
        }
      }
      assignProp(this, "shape", shape);
      return shape;
    },
    checks: []
  });
  return clone(schema, def);
}
function required(Class, schema, mask) {
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const oldShape = schema._zod.def.shape;
      const shape = { ...oldShape };
      if (mask) {
        for (const key in mask) {
          if (!(key in shape)) {
            throw new Error(`Unrecognized key: "${key}"`);
          }
          if (!mask[key])
            continue;
          shape[key] = new Class({
            type: "nonoptional",
            innerType: oldShape[key]
          });
        }
      } else {
        for (const key in oldShape) {
          shape[key] = new Class({
            type: "nonoptional",
            innerType: oldShape[key]
          });
        }
      }
      assignProp(this, "shape", shape);
      return shape;
    }
  });
  return clone(schema, def);
}
function aborted(x, startIndex = 0) {
  if (x.aborted === true)
    return true;
  for (let i = startIndex;i < x.issues.length; i++) {
    if (x.issues[i]?.continue !== true) {
      return true;
    }
  }
  return false;
}
function explicitlyAborted(x, startIndex = 0) {
  if (x.aborted === true)
    return true;
  for (let i = startIndex;i < x.issues.length; i++) {
    if (x.issues[i]?.continue === false) {
      return true;
    }
  }
  return false;
}
function prefixIssues(path, issues) {
  return issues.map((iss) => {
    var _a;
    (_a = iss).path ?? (_a.path = []);
    iss.path.unshift(path);
    return iss;
  });
}
function unwrapMessage(message) {
  return typeof message === "string" ? message : message?.message;
}
function finalizeIssue(iss, ctx, config) {
  const message = iss.message ? iss.message : unwrapMessage(iss.inst?._zod.def?.error?.(iss)) ?? unwrapMessage(ctx?.error?.(iss)) ?? unwrapMessage(config.customError?.(iss)) ?? unwrapMessage(config.localeError?.(iss)) ?? "Invalid input";
  const { inst: _inst, continue: _continue, input: _input, ...rest } = iss;
  rest.path ?? (rest.path = []);
  rest.message = message;
  if (ctx?.reportInput) {
    rest.input = _input;
  }
  return rest;
}
function getLengthableOrigin(input) {
  if (Array.isArray(input))
    return "array";
  if (typeof input === "string")
    return "string";
  return "unknown";
}
function issue(...args) {
  const [iss, input, inst] = args;
  if (typeof iss === "string") {
    return {
      message: iss,
      code: "custom",
      input,
      inst
    };
  }
  return { ...iss };
}

// ../node_modules/zod/v4/core/errors.js
var initializer = (inst, def) => {
  inst.name = "$ZodError";
  Object.defineProperty(inst, "_zod", {
    value: inst._zod,
    enumerable: false
  });
  Object.defineProperty(inst, "issues", {
    value: def,
    enumerable: false
  });
  inst.message = JSON.stringify(def, jsonStringifyReplacer, 2);
  Object.defineProperty(inst, "toString", {
    value: () => inst.message,
    enumerable: false
  });
};
var $ZodError = $constructor("$ZodError", initializer);
var $ZodRealError = $constructor("$ZodError", initializer, { Parent: Error });
function flattenError(error, mapper = (issue) => issue.message) {
  const fieldErrors = {};
  const formErrors = [];
  for (const sub of error.issues) {
    if (sub.path.length > 0) {
      fieldErrors[sub.path[0]] = fieldErrors[sub.path[0]] || [];
      fieldErrors[sub.path[0]].push(mapper(sub));
    } else {
      formErrors.push(mapper(sub));
    }
  }
  return { formErrors, fieldErrors };
}
function formatError(error, mapper = (issue) => issue.message) {
  const fieldErrors = { _errors: [] };
  const processError = (error, path = []) => {
    for (const issue of error.issues) {
      if (issue.code === "invalid_union" && issue.errors.length) {
        issue.errors.map((issues) => processError({ issues }, [...path, ...issue.path]));
      } else if (issue.code === "invalid_key") {
        processError({ issues: issue.issues }, [...path, ...issue.path]);
      } else if (issue.code === "invalid_element") {
        processError({ issues: issue.issues }, [...path, ...issue.path]);
      } else {
        const fullpath = [...path, ...issue.path];
        if (fullpath.length === 0) {
          fieldErrors._errors.push(mapper(issue));
        } else {
          let curr = fieldErrors;
          let i = 0;
          while (i < fullpath.length) {
            const el = fullpath[i];
            const terminal = i === fullpath.length - 1;
            if (!terminal) {
              curr[el] = curr[el] || { _errors: [] };
            } else {
              curr[el] = curr[el] || { _errors: [] };
              curr[el]._errors.push(mapper(issue));
            }
            curr = curr[el];
            i++;
          }
        }
      }
    }
  };
  processError(error);
  return fieldErrors;
}

// ../node_modules/zod/v4/core/parse.js
var _parse = (_Err) => (schema, value, _ctx, _params) => {
  const ctx = _ctx ? { ..._ctx, async: false } : { async: false };
  const result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise) {
    throw new $ZodAsyncError;
  }
  if (result.issues.length) {
    const e = new (_params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
    captureStackTrace(e, _params?.callee);
    throw e;
  }
  return result.value;
};
var _parseAsync = (_Err) => async (schema, value, _ctx, params) => {
  const ctx = _ctx ? { ..._ctx, async: true } : { async: true };
  let result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise)
    result = await result;
  if (result.issues.length) {
    const e = new (params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
    captureStackTrace(e, params?.callee);
    throw e;
  }
  return result.value;
};
var _safeParse = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, async: false } : { async: false };
  const result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise) {
    throw new $ZodAsyncError;
  }
  return result.issues.length ? {
    success: false,
    error: new (_Err ?? $ZodError)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  } : { success: true, data: result.value };
};
var safeParse = /* @__PURE__ */ _safeParse($ZodRealError);
var _safeParseAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, async: true } : { async: true };
  let result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise)
    result = await result;
  return result.issues.length ? {
    success: false,
    error: new _Err(result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  } : { success: true, data: result.value };
};
var safeParseAsync = /* @__PURE__ */ _safeParseAsync($ZodRealError);
var _encode = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _parse(_Err)(schema, value, ctx);
};
var _decode = (_Err) => (schema, value, _ctx) => {
  return _parse(_Err)(schema, value, _ctx);
};
var _encodeAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _parseAsync(_Err)(schema, value, ctx);
};
var _decodeAsync = (_Err) => async (schema, value, _ctx) => {
  return _parseAsync(_Err)(schema, value, _ctx);
};
var _safeEncode = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _safeParse(_Err)(schema, value, ctx);
};
var _safeDecode = (_Err) => (schema, value, _ctx) => {
  return _safeParse(_Err)(schema, value, _ctx);
};
var _safeEncodeAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _safeParseAsync(_Err)(schema, value, ctx);
};
var _safeDecodeAsync = (_Err) => async (schema, value, _ctx) => {
  return _safeParseAsync(_Err)(schema, value, _ctx);
};
// ../node_modules/zod/v4/core/regexes.js
var cuid = /^[cC][0-9a-z]{6,}$/;
var cuid2 = /^[0-9a-z]+$/;
var ulid = /^[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}$/;
var xid = /^[0-9a-vA-V]{20}$/;
var ksuid = /^[A-Za-z0-9]{27}$/;
var nanoid = /^[a-zA-Z0-9_-]{21}$/;
var duration = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/;
var guid = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;
var uuid = (version) => {
  if (!version)
    return /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/;
  return new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${version}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`);
};
var email = /^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-\.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;
var _emoji = `^(\\p{Extended_Pictographic}|\\p{Emoji_Component})+$`;
function emoji() {
  return new RegExp(_emoji, "u");
}
var ipv4 = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/;
var ipv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/;
var cidrv4 = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/;
var cidrv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|::|([0-9a-fA-F]{1,4})?::([0-9a-fA-F]{1,4}:?){0,6})\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/;
var base64 = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/;
var base64url = /^[A-Za-z0-9_-]*$/;
var httpProtocol = /^https?$/;
var e164 = /^\+[1-9]\d{6,14}$/;
var dateSource = `(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))`;
var date = /* @__PURE__ */ new RegExp(`^${dateSource}$`);
function timeSource(args) {
  const hhmm = `(?:[01]\\d|2[0-3]):[0-5]\\d`;
  const regex = typeof args.precision === "number" ? args.precision === -1 ? `${hhmm}` : args.precision === 0 ? `${hhmm}:[0-5]\\d` : `${hhmm}:[0-5]\\d\\.\\d{${args.precision}}` : `${hhmm}(?::[0-5]\\d(?:\\.\\d+)?)?`;
  return regex;
}
function time(args) {
  return new RegExp(`^${timeSource(args)}$`);
}
function datetime(args) {
  const time = timeSource({ precision: args.precision });
  const opts = ["Z"];
  if (args.local)
    opts.push("");
  if (args.offset)
    opts.push(`([+-](?:[01]\\d|2[0-3]):[0-5]\\d)`);
  const timeRegex = `${time}(?:${opts.join("|")})`;
  return new RegExp(`^${dateSource}T(?:${timeRegex})$`);
}
var string = (params) => {
  const regex = params ? `[\\s\\S]{${params?.minimum ?? 0},${params?.maximum ?? ""}}` : `[\\s\\S]*`;
  return new RegExp(`^${regex}$`);
};
var integer = /^-?\d+$/;
var number = /^-?\d+(?:\.\d+)?$/;
var boolean = /^(?:true|false)$/i;
var _null = /^null$/i;
var lowercase = /^[^A-Z]*$/;
var uppercase = /^[^a-z]*$/;

// ../node_modules/zod/v4/core/checks.js
var $ZodCheck = /* @__PURE__ */ $constructor("$ZodCheck", (inst, def) => {
  var _a;
  inst._zod ?? (inst._zod = {});
  inst._zod.def = def;
  (_a = inst._zod).onattach ?? (_a.onattach = []);
});
var numericOriginMap = {
  number: "number",
  bigint: "bigint",
  object: "date"
};
var $ZodCheckLessThan = /* @__PURE__ */ $constructor("$ZodCheckLessThan", (inst, def) => {
  $ZodCheck.init(inst, def);
  const origin = numericOriginMap[typeof def.value];
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    const curr = (def.inclusive ? bag.maximum : bag.exclusiveMaximum) ?? Number.POSITIVE_INFINITY;
    if (def.value < curr) {
      if (def.inclusive)
        bag.maximum = def.value;
      else
        bag.exclusiveMaximum = def.value;
    }
  });
  inst._zod.check = (payload) => {
    if (def.inclusive ? payload.value <= def.value : payload.value < def.value) {
      return;
    }
    payload.issues.push({
      origin,
      code: "too_big",
      maximum: typeof def.value === "object" ? def.value.getTime() : def.value,
      input: payload.value,
      inclusive: def.inclusive,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckGreaterThan = /* @__PURE__ */ $constructor("$ZodCheckGreaterThan", (inst, def) => {
  $ZodCheck.init(inst, def);
  const origin = numericOriginMap[typeof def.value];
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    const curr = (def.inclusive ? bag.minimum : bag.exclusiveMinimum) ?? Number.NEGATIVE_INFINITY;
    if (def.value > curr) {
      if (def.inclusive)
        bag.minimum = def.value;
      else
        bag.exclusiveMinimum = def.value;
    }
  });
  inst._zod.check = (payload) => {
    if (def.inclusive ? payload.value >= def.value : payload.value > def.value) {
      return;
    }
    payload.issues.push({
      origin,
      code: "too_small",
      minimum: typeof def.value === "object" ? def.value.getTime() : def.value,
      input: payload.value,
      inclusive: def.inclusive,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckMultipleOf = /* @__PURE__ */ $constructor("$ZodCheckMultipleOf", (inst, def) => {
  $ZodCheck.init(inst, def);
  inst._zod.onattach.push((inst) => {
    var _a;
    (_a = inst._zod.bag).multipleOf ?? (_a.multipleOf = def.value);
  });
  inst._zod.check = (payload) => {
    if (typeof payload.value !== typeof def.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    const isMultiple = typeof payload.value === "bigint" ? payload.value % def.value === BigInt(0) : floatSafeRemainder(payload.value, def.value) === 0;
    if (isMultiple)
      return;
    payload.issues.push({
      origin: typeof payload.value,
      code: "not_multiple_of",
      divisor: def.value,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckNumberFormat = /* @__PURE__ */ $constructor("$ZodCheckNumberFormat", (inst, def) => {
  $ZodCheck.init(inst, def);
  def.format = def.format || "float64";
  const isInt = def.format?.includes("int");
  const origin = isInt ? "int" : "number";
  const [minimum, maximum] = NUMBER_FORMAT_RANGES[def.format];
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.format = def.format;
    bag.minimum = minimum;
    bag.maximum = maximum;
    if (isInt)
      bag.pattern = integer;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    if (isInt) {
      if (!Number.isInteger(input)) {
        payload.issues.push({
          expected: origin,
          format: def.format,
          code: "invalid_type",
          continue: false,
          input,
          inst
        });
        return;
      }
      if (!Number.isSafeInteger(input)) {
        if (input > 0) {
          payload.issues.push({
            input,
            code: "too_big",
            maximum: Number.MAX_SAFE_INTEGER,
            note: "Integers must be within the safe integer range.",
            inst,
            origin,
            inclusive: true,
            continue: !def.abort
          });
        } else {
          payload.issues.push({
            input,
            code: "too_small",
            minimum: Number.MIN_SAFE_INTEGER,
            note: "Integers must be within the safe integer range.",
            inst,
            origin,
            inclusive: true,
            continue: !def.abort
          });
        }
        return;
      }
    }
    if (input < minimum) {
      payload.issues.push({
        origin: "number",
        input,
        code: "too_small",
        minimum,
        inclusive: true,
        inst,
        continue: !def.abort
      });
    }
    if (input > maximum) {
      payload.issues.push({
        origin: "number",
        input,
        code: "too_big",
        maximum,
        inclusive: true,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodCheckMaxLength = /* @__PURE__ */ $constructor("$ZodCheckMaxLength", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== undefined;
  });
  inst._zod.onattach.push((inst) => {
    const curr = inst._zod.bag.maximum ?? Number.POSITIVE_INFINITY;
    if (def.maximum < curr)
      inst._zod.bag.maximum = def.maximum;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const length = input.length;
    if (length <= def.maximum)
      return;
    const origin = getLengthableOrigin(input);
    payload.issues.push({
      origin,
      code: "too_big",
      maximum: def.maximum,
      inclusive: true,
      input,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckMinLength = /* @__PURE__ */ $constructor("$ZodCheckMinLength", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== undefined;
  });
  inst._zod.onattach.push((inst) => {
    const curr = inst._zod.bag.minimum ?? Number.NEGATIVE_INFINITY;
    if (def.minimum > curr)
      inst._zod.bag.minimum = def.minimum;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const length = input.length;
    if (length >= def.minimum)
      return;
    const origin = getLengthableOrigin(input);
    payload.issues.push({
      origin,
      code: "too_small",
      minimum: def.minimum,
      inclusive: true,
      input,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckLengthEquals = /* @__PURE__ */ $constructor("$ZodCheckLengthEquals", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== undefined;
  });
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.minimum = def.length;
    bag.maximum = def.length;
    bag.length = def.length;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const length = input.length;
    if (length === def.length)
      return;
    const origin = getLengthableOrigin(input);
    const tooBig = length > def.length;
    payload.issues.push({
      origin,
      ...tooBig ? { code: "too_big", maximum: def.length } : { code: "too_small", minimum: def.length },
      inclusive: true,
      exact: true,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckStringFormat = /* @__PURE__ */ $constructor("$ZodCheckStringFormat", (inst, def) => {
  var _a, _b;
  $ZodCheck.init(inst, def);
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.format = def.format;
    if (def.pattern) {
      bag.patterns ?? (bag.patterns = new Set);
      bag.patterns.add(def.pattern);
    }
  });
  if (def.pattern)
    (_a = inst._zod).check ?? (_a.check = (payload) => {
      def.pattern.lastIndex = 0;
      if (def.pattern.test(payload.value))
        return;
      payload.issues.push({
        origin: "string",
        code: "invalid_format",
        format: def.format,
        input: payload.value,
        ...def.pattern ? { pattern: def.pattern.toString() } : {},
        inst,
        continue: !def.abort
      });
    });
  else
    (_b = inst._zod).check ?? (_b.check = () => {});
});
var $ZodCheckRegex = /* @__PURE__ */ $constructor("$ZodCheckRegex", (inst, def) => {
  $ZodCheckStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    def.pattern.lastIndex = 0;
    if (def.pattern.test(payload.value))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "regex",
      input: payload.value,
      pattern: def.pattern.toString(),
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckLowerCase = /* @__PURE__ */ $constructor("$ZodCheckLowerCase", (inst, def) => {
  def.pattern ?? (def.pattern = lowercase);
  $ZodCheckStringFormat.init(inst, def);
});
var $ZodCheckUpperCase = /* @__PURE__ */ $constructor("$ZodCheckUpperCase", (inst, def) => {
  def.pattern ?? (def.pattern = uppercase);
  $ZodCheckStringFormat.init(inst, def);
});
var $ZodCheckIncludes = /* @__PURE__ */ $constructor("$ZodCheckIncludes", (inst, def) => {
  $ZodCheck.init(inst, def);
  const escapedRegex = escapeRegex(def.includes);
  const pattern = new RegExp(typeof def.position === "number" ? `^.{${def.position}}${escapedRegex}` : escapedRegex);
  def.pattern = pattern;
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.patterns ?? (bag.patterns = new Set);
    bag.patterns.add(pattern);
  });
  inst._zod.check = (payload) => {
    if (payload.value.includes(def.includes, def.position))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "includes",
      includes: def.includes,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckStartsWith = /* @__PURE__ */ $constructor("$ZodCheckStartsWith", (inst, def) => {
  $ZodCheck.init(inst, def);
  const pattern = new RegExp(`^${escapeRegex(def.prefix)}.*`);
  def.pattern ?? (def.pattern = pattern);
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.patterns ?? (bag.patterns = new Set);
    bag.patterns.add(pattern);
  });
  inst._zod.check = (payload) => {
    if (payload.value.startsWith(def.prefix))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "starts_with",
      prefix: def.prefix,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckEndsWith = /* @__PURE__ */ $constructor("$ZodCheckEndsWith", (inst, def) => {
  $ZodCheck.init(inst, def);
  const pattern = new RegExp(`.*${escapeRegex(def.suffix)}$`);
  def.pattern ?? (def.pattern = pattern);
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.patterns ?? (bag.patterns = new Set);
    bag.patterns.add(pattern);
  });
  inst._zod.check = (payload) => {
    if (payload.value.endsWith(def.suffix))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "ends_with",
      suffix: def.suffix,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckOverwrite = /* @__PURE__ */ $constructor("$ZodCheckOverwrite", (inst, def) => {
  $ZodCheck.init(inst, def);
  inst._zod.check = (payload) => {
    payload.value = def.tx(payload.value);
  };
});

// ../node_modules/zod/v4/core/doc.js
class Doc {
  constructor(args = []) {
    this.content = [];
    this.indent = 0;
    if (this)
      this.args = args;
  }
  indented(fn) {
    this.indent += 1;
    fn(this);
    this.indent -= 1;
  }
  write(arg) {
    if (typeof arg === "function") {
      arg(this, { execution: "sync" });
      arg(this, { execution: "async" });
      return;
    }
    const content = arg;
    const lines = content.split(`
`).filter((x) => x);
    const minIndent = Math.min(...lines.map((x) => x.length - x.trimStart().length));
    const dedented = lines.map((x) => x.slice(minIndent)).map((x) => " ".repeat(this.indent * 2) + x);
    for (const line of dedented) {
      this.content.push(line);
    }
  }
  compile() {
    const F = Function;
    const args = this?.args;
    const content = this?.content ?? [``];
    const lines = [...content.map((x) => `  ${x}`)];
    return new F(...args, lines.join(`
`));
  }
}

// ../node_modules/zod/v4/core/versions.js
var version = {
  major: 4,
  minor: 4,
  patch: 3
};

// ../node_modules/zod/v4/core/schemas.js
var $ZodType = /* @__PURE__ */ $constructor("$ZodType", (inst, def) => {
  var _a;
  inst ?? (inst = {});
  inst._zod.def = def;
  inst._zod.bag = inst._zod.bag || {};
  inst._zod.version = version;
  const checks = [...inst._zod.def.checks ?? []];
  if (inst._zod.traits.has("$ZodCheck")) {
    checks.unshift(inst);
  }
  for (const ch of checks) {
    for (const fn of ch._zod.onattach) {
      fn(inst);
    }
  }
  if (checks.length === 0) {
    (_a = inst._zod).deferred ?? (_a.deferred = []);
    inst._zod.deferred?.push(() => {
      inst._zod.run = inst._zod.parse;
    });
  } else {
    const runChecks = (payload, checks, ctx) => {
      let isAborted = aborted(payload);
      let asyncResult;
      for (const ch of checks) {
        if (ch._zod.def.when) {
          if (explicitlyAborted(payload))
            continue;
          const shouldRun = ch._zod.def.when(payload);
          if (!shouldRun)
            continue;
        } else if (isAborted) {
          continue;
        }
        const currLen = payload.issues.length;
        const _ = ch._zod.check(payload);
        if (_ instanceof Promise && ctx?.async === false) {
          throw new $ZodAsyncError;
        }
        if (asyncResult || _ instanceof Promise) {
          asyncResult = (asyncResult ?? Promise.resolve()).then(async () => {
            await _;
            const nextLen = payload.issues.length;
            if (nextLen === currLen)
              return;
            if (!isAborted)
              isAborted = aborted(payload, currLen);
          });
        } else {
          const nextLen = payload.issues.length;
          if (nextLen === currLen)
            continue;
          if (!isAborted)
            isAborted = aborted(payload, currLen);
        }
      }
      if (asyncResult) {
        return asyncResult.then(() => {
          return payload;
        });
      }
      return payload;
    };
    const handleCanaryResult = (canary, payload, ctx) => {
      if (aborted(canary)) {
        canary.aborted = true;
        return canary;
      }
      const checkResult = runChecks(payload, checks, ctx);
      if (checkResult instanceof Promise) {
        if (ctx.async === false)
          throw new $ZodAsyncError;
        return checkResult.then((checkResult) => inst._zod.parse(checkResult, ctx));
      }
      return inst._zod.parse(checkResult, ctx);
    };
    inst._zod.run = (payload, ctx) => {
      if (ctx.skipChecks) {
        return inst._zod.parse(payload, ctx);
      }
      if (ctx.direction === "backward") {
        const canary = inst._zod.parse({ value: payload.value, issues: [] }, { ...ctx, skipChecks: true });
        if (canary instanceof Promise) {
          return canary.then((canary) => {
            return handleCanaryResult(canary, payload, ctx);
          });
        }
        return handleCanaryResult(canary, payload, ctx);
      }
      const result = inst._zod.parse(payload, ctx);
      if (result instanceof Promise) {
        if (ctx.async === false)
          throw new $ZodAsyncError;
        return result.then((result) => runChecks(result, checks, ctx));
      }
      return runChecks(result, checks, ctx);
    };
  }
  defineLazy(inst, "~standard", () => ({
    validate: (value) => {
      try {
        const r = safeParse(inst, value);
        return r.success ? { value: r.data } : { issues: r.error?.issues };
      } catch (_) {
        return safeParseAsync(inst, value).then((r) => r.success ? { value: r.data } : { issues: r.error?.issues });
      }
    },
    vendor: "zod",
    version: 1
  }));
});
var $ZodString = /* @__PURE__ */ $constructor("$ZodString", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = [...inst?._zod.bag?.patterns ?? []].pop() ?? string(inst._zod.bag);
  inst._zod.parse = (payload, _) => {
    if (def.coerce)
      try {
        payload.value = String(payload.value);
      } catch (_) {}
    if (typeof payload.value === "string")
      return payload;
    payload.issues.push({
      expected: "string",
      code: "invalid_type",
      input: payload.value,
      inst
    });
    return payload;
  };
});
var $ZodStringFormat = /* @__PURE__ */ $constructor("$ZodStringFormat", (inst, def) => {
  $ZodCheckStringFormat.init(inst, def);
  $ZodString.init(inst, def);
});
var $ZodGUID = /* @__PURE__ */ $constructor("$ZodGUID", (inst, def) => {
  def.pattern ?? (def.pattern = guid);
  $ZodStringFormat.init(inst, def);
});
var $ZodUUID = /* @__PURE__ */ $constructor("$ZodUUID", (inst, def) => {
  if (def.version) {
    const versionMap = {
      v1: 1,
      v2: 2,
      v3: 3,
      v4: 4,
      v5: 5,
      v6: 6,
      v7: 7,
      v8: 8
    };
    const v = versionMap[def.version];
    if (v === undefined)
      throw new Error(`Invalid UUID version: "${def.version}"`);
    def.pattern ?? (def.pattern = uuid(v));
  } else
    def.pattern ?? (def.pattern = uuid());
  $ZodStringFormat.init(inst, def);
});
var $ZodEmail = /* @__PURE__ */ $constructor("$ZodEmail", (inst, def) => {
  def.pattern ?? (def.pattern = email);
  $ZodStringFormat.init(inst, def);
});
var $ZodURL = /* @__PURE__ */ $constructor("$ZodURL", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    try {
      const trimmed = payload.value.trim();
      if (!def.normalize && def.protocol?.source === httpProtocol.source) {
        if (!/^https?:\/\//i.test(trimmed)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid URL format",
            input: payload.value,
            inst,
            continue: !def.abort
          });
          return;
        }
      }
      const url = new URL(trimmed);
      if (def.hostname) {
        def.hostname.lastIndex = 0;
        if (!def.hostname.test(url.hostname)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid hostname",
            pattern: def.hostname.source,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        }
      }
      if (def.protocol) {
        def.protocol.lastIndex = 0;
        if (!def.protocol.test(url.protocol.endsWith(":") ? url.protocol.slice(0, -1) : url.protocol)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid protocol",
            pattern: def.protocol.source,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        }
      }
      if (def.normalize) {
        payload.value = url.href;
      } else {
        payload.value = trimmed;
      }
      return;
    } catch (_) {
      payload.issues.push({
        code: "invalid_format",
        format: "url",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodEmoji = /* @__PURE__ */ $constructor("$ZodEmoji", (inst, def) => {
  def.pattern ?? (def.pattern = emoji());
  $ZodStringFormat.init(inst, def);
});
var $ZodNanoID = /* @__PURE__ */ $constructor("$ZodNanoID", (inst, def) => {
  def.pattern ?? (def.pattern = nanoid);
  $ZodStringFormat.init(inst, def);
});
var $ZodCUID = /* @__PURE__ */ $constructor("$ZodCUID", (inst, def) => {
  def.pattern ?? (def.pattern = cuid);
  $ZodStringFormat.init(inst, def);
});
var $ZodCUID2 = /* @__PURE__ */ $constructor("$ZodCUID2", (inst, def) => {
  def.pattern ?? (def.pattern = cuid2);
  $ZodStringFormat.init(inst, def);
});
var $ZodULID = /* @__PURE__ */ $constructor("$ZodULID", (inst, def) => {
  def.pattern ?? (def.pattern = ulid);
  $ZodStringFormat.init(inst, def);
});
var $ZodXID = /* @__PURE__ */ $constructor("$ZodXID", (inst, def) => {
  def.pattern ?? (def.pattern = xid);
  $ZodStringFormat.init(inst, def);
});
var $ZodKSUID = /* @__PURE__ */ $constructor("$ZodKSUID", (inst, def) => {
  def.pattern ?? (def.pattern = ksuid);
  $ZodStringFormat.init(inst, def);
});
var $ZodISODateTime = /* @__PURE__ */ $constructor("$ZodISODateTime", (inst, def) => {
  def.pattern ?? (def.pattern = datetime(def));
  $ZodStringFormat.init(inst, def);
});
var $ZodISODate = /* @__PURE__ */ $constructor("$ZodISODate", (inst, def) => {
  def.pattern ?? (def.pattern = date);
  $ZodStringFormat.init(inst, def);
});
var $ZodISOTime = /* @__PURE__ */ $constructor("$ZodISOTime", (inst, def) => {
  def.pattern ?? (def.pattern = time(def));
  $ZodStringFormat.init(inst, def);
});
var $ZodISODuration = /* @__PURE__ */ $constructor("$ZodISODuration", (inst, def) => {
  def.pattern ?? (def.pattern = duration);
  $ZodStringFormat.init(inst, def);
});
var $ZodIPv4 = /* @__PURE__ */ $constructor("$ZodIPv4", (inst, def) => {
  def.pattern ?? (def.pattern = ipv4);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.format = `ipv4`;
});
var $ZodIPv6 = /* @__PURE__ */ $constructor("$ZodIPv6", (inst, def) => {
  def.pattern ?? (def.pattern = ipv6);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.format = `ipv6`;
  inst._zod.check = (payload) => {
    try {
      new URL(`http://[${payload.value}]`);
    } catch {
      payload.issues.push({
        code: "invalid_format",
        format: "ipv6",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodCIDRv4 = /* @__PURE__ */ $constructor("$ZodCIDRv4", (inst, def) => {
  def.pattern ?? (def.pattern = cidrv4);
  $ZodStringFormat.init(inst, def);
});
var $ZodCIDRv6 = /* @__PURE__ */ $constructor("$ZodCIDRv6", (inst, def) => {
  def.pattern ?? (def.pattern = cidrv6);
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    const parts = payload.value.split("/");
    try {
      if (parts.length !== 2)
        throw new Error;
      const [address, prefix] = parts;
      if (!prefix)
        throw new Error;
      const prefixNum = Number(prefix);
      if (`${prefixNum}` !== prefix)
        throw new Error;
      if (prefixNum < 0 || prefixNum > 128)
        throw new Error;
      new URL(`http://[${address}]`);
    } catch {
      payload.issues.push({
        code: "invalid_format",
        format: "cidrv6",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
function isValidBase64(data) {
  if (data === "")
    return true;
  if (/\s/.test(data))
    return false;
  if (data.length % 4 !== 0)
    return false;
  try {
    atob(data);
    return true;
  } catch {
    return false;
  }
}
var $ZodBase64 = /* @__PURE__ */ $constructor("$ZodBase64", (inst, def) => {
  def.pattern ?? (def.pattern = base64);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.contentEncoding = "base64";
  inst._zod.check = (payload) => {
    if (isValidBase64(payload.value))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "base64",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
function isValidBase64URL(data) {
  if (!base64url.test(data))
    return false;
  const base64 = data.replace(/[-_]/g, (c) => c === "-" ? "+" : "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  return isValidBase64(padded);
}
var $ZodBase64URL = /* @__PURE__ */ $constructor("$ZodBase64URL", (inst, def) => {
  def.pattern ?? (def.pattern = base64url);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.contentEncoding = "base64url";
  inst._zod.check = (payload) => {
    if (isValidBase64URL(payload.value))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodE164 = /* @__PURE__ */ $constructor("$ZodE164", (inst, def) => {
  def.pattern ?? (def.pattern = e164);
  $ZodStringFormat.init(inst, def);
});
function isValidJWT(token, algorithm = null) {
  try {
    const tokensParts = token.split(".");
    if (tokensParts.length !== 3)
      return false;
    const [header] = tokensParts;
    if (!header)
      return false;
    const parsedHeader = JSON.parse(atob(header));
    if ("typ" in parsedHeader && parsedHeader?.typ !== "JWT")
      return false;
    if (!parsedHeader.alg)
      return false;
    if (algorithm && (!("alg" in parsedHeader) || parsedHeader.alg !== algorithm))
      return false;
    return true;
  } catch {
    return false;
  }
}
var $ZodJWT = /* @__PURE__ */ $constructor("$ZodJWT", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    if (isValidJWT(payload.value, def.alg))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodNumber = /* @__PURE__ */ $constructor("$ZodNumber", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = inst._zod.bag.pattern ?? number;
  inst._zod.parse = (payload, _ctx) => {
    if (def.coerce)
      try {
        payload.value = Number(payload.value);
      } catch (_) {}
    const input = payload.value;
    if (typeof input === "number" && !Number.isNaN(input) && Number.isFinite(input)) {
      return payload;
    }
    const received = typeof input === "number" ? Number.isNaN(input) ? "NaN" : !Number.isFinite(input) ? "Infinity" : undefined : undefined;
    payload.issues.push({
      expected: "number",
      code: "invalid_type",
      input,
      inst,
      ...received ? { received } : {}
    });
    return payload;
  };
});
var $ZodNumberFormat = /* @__PURE__ */ $constructor("$ZodNumberFormat", (inst, def) => {
  $ZodCheckNumberFormat.init(inst, def);
  $ZodNumber.init(inst, def);
});
var $ZodBoolean = /* @__PURE__ */ $constructor("$ZodBoolean", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = boolean;
  inst._zod.parse = (payload, _ctx) => {
    if (def.coerce)
      try {
        payload.value = Boolean(payload.value);
      } catch (_) {}
    const input = payload.value;
    if (typeof input === "boolean")
      return payload;
    payload.issues.push({
      expected: "boolean",
      code: "invalid_type",
      input,
      inst
    });
    return payload;
  };
});
var $ZodNull = /* @__PURE__ */ $constructor("$ZodNull", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = _null;
  inst._zod.values = new Set([null]);
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (input === null)
      return payload;
    payload.issues.push({
      expected: "null",
      code: "invalid_type",
      input,
      inst
    });
    return payload;
  };
});
var $ZodUnknown = /* @__PURE__ */ $constructor("$ZodUnknown", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload) => payload;
});
var $ZodNever = /* @__PURE__ */ $constructor("$ZodNever", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _ctx) => {
    payload.issues.push({
      expected: "never",
      code: "invalid_type",
      input: payload.value,
      inst
    });
    return payload;
  };
});
function handleArrayResult(result, final, index) {
  if (result.issues.length) {
    final.issues.push(...prefixIssues(index, result.issues));
  }
  final.value[index] = result.value;
}
var $ZodArray = /* @__PURE__ */ $constructor("$ZodArray", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    if (!Array.isArray(input)) {
      payload.issues.push({
        expected: "array",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    payload.value = Array(input.length);
    const proms = [];
    for (let i = 0;i < input.length; i++) {
      const item = input[i];
      const result = def.element._zod.run({
        value: item,
        issues: []
      }, ctx);
      if (result instanceof Promise) {
        proms.push(result.then((result) => handleArrayResult(result, payload, i)));
      } else {
        handleArrayResult(result, payload, i);
      }
    }
    if (proms.length) {
      return Promise.all(proms).then(() => payload);
    }
    return payload;
  };
});
function handlePropertyResult(result, final, key, input, isOptionalIn, isOptionalOut) {
  const isPresent = key in input;
  if (result.issues.length) {
    if (isOptionalIn && isOptionalOut && !isPresent) {
      return;
    }
    final.issues.push(...prefixIssues(key, result.issues));
  }
  if (!isPresent && !isOptionalIn) {
    if (!result.issues.length) {
      final.issues.push({
        code: "invalid_type",
        expected: "nonoptional",
        input: undefined,
        path: [key]
      });
    }
    return;
  }
  if (result.value === undefined) {
    if (isPresent) {
      final.value[key] = undefined;
    }
  } else {
    final.value[key] = result.value;
  }
}
function normalizeDef(def) {
  const keys = Object.keys(def.shape);
  for (const k of keys) {
    if (!def.shape?.[k]?._zod?.traits?.has("$ZodType")) {
      throw new Error(`Invalid element at key "${k}": expected a Zod schema`);
    }
  }
  const okeys = optionalKeys(def.shape);
  return {
    ...def,
    keys,
    keySet: new Set(keys),
    numKeys: keys.length,
    optionalKeys: new Set(okeys)
  };
}
function handleCatchall(proms, input, payload, ctx, def, inst) {
  const unrecognized = [];
  const keySet = def.keySet;
  const _catchall = def.catchall._zod;
  const t = _catchall.def.type;
  const isOptionalIn = _catchall.optin === "optional";
  const isOptionalOut = _catchall.optout === "optional";
  for (const key in input) {
    if (key === "__proto__")
      continue;
    if (keySet.has(key))
      continue;
    if (t === "never") {
      unrecognized.push(key);
      continue;
    }
    const r = _catchall.run({ value: input[key], issues: [] }, ctx);
    if (r instanceof Promise) {
      proms.push(r.then((r) => handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut)));
    } else {
      handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut);
    }
  }
  if (unrecognized.length) {
    payload.issues.push({
      code: "unrecognized_keys",
      keys: unrecognized,
      input,
      inst
    });
  }
  if (!proms.length)
    return payload;
  return Promise.all(proms).then(() => {
    return payload;
  });
}
var $ZodObject = /* @__PURE__ */ $constructor("$ZodObject", (inst, def) => {
  $ZodType.init(inst, def);
  const desc = Object.getOwnPropertyDescriptor(def, "shape");
  if (!desc?.get) {
    const sh = def.shape;
    Object.defineProperty(def, "shape", {
      get: () => {
        const newSh = { ...sh };
        Object.defineProperty(def, "shape", {
          value: newSh
        });
        return newSh;
      }
    });
  }
  const _normalized = cached(() => normalizeDef(def));
  defineLazy(inst._zod, "propValues", () => {
    const shape = def.shape;
    const propValues = {};
    for (const key in shape) {
      const field = shape[key]._zod;
      if (field.values) {
        propValues[key] ?? (propValues[key] = new Set);
        for (const v of field.values)
          propValues[key].add(v);
      }
    }
    return propValues;
  });
  const isObject2 = isObject;
  const catchall = def.catchall;
  let value;
  inst._zod.parse = (payload, ctx) => {
    value ?? (value = _normalized.value);
    const input = payload.value;
    if (!isObject2(input)) {
      payload.issues.push({
        expected: "object",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    payload.value = {};
    const proms = [];
    const shape = value.shape;
    for (const key of value.keys) {
      const el = shape[key];
      const isOptionalIn = el._zod.optin === "optional";
      const isOptionalOut = el._zod.optout === "optional";
      const r = el._zod.run({ value: input[key], issues: [] }, ctx);
      if (r instanceof Promise) {
        proms.push(r.then((r) => handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut)));
      } else {
        handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut);
      }
    }
    if (!catchall) {
      return proms.length ? Promise.all(proms).then(() => payload) : payload;
    }
    return handleCatchall(proms, input, payload, ctx, _normalized.value, inst);
  };
});
var $ZodObjectJIT = /* @__PURE__ */ $constructor("$ZodObjectJIT", (inst, def) => {
  $ZodObject.init(inst, def);
  const superParse = inst._zod.parse;
  const _normalized = cached(() => normalizeDef(def));
  const generateFastpass = (shape) => {
    const doc = new Doc(["shape", "payload", "ctx"]);
    const normalized = _normalized.value;
    const parseStr = (key) => {
      const k = esc(key);
      return `shape[${k}]._zod.run({ value: input[${k}], issues: [] }, ctx)`;
    };
    doc.write(`const input = payload.value;`);
    const ids = Object.create(null);
    let counter = 0;
    for (const key of normalized.keys) {
      ids[key] = `key_${counter++}`;
    }
    doc.write(`const newResult = {};`);
    for (const key of normalized.keys) {
      const id = ids[key];
      const k = esc(key);
      const schema = shape[key];
      const isOptionalIn = schema?._zod?.optin === "optional";
      const isOptionalOut = schema?._zod?.optout === "optional";
      doc.write(`const ${id} = ${parseStr(key)};`);
      if (isOptionalIn && isOptionalOut) {
        doc.write(`
        if (${id}.issues.length) {
          if (${k} in input) {
            payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
              ...iss,
              path: iss.path ? [${k}, ...iss.path] : [${k}]
            })));
          }
        }
        
        if (${id}.value === undefined) {
          if (${k} in input) {
            newResult[${k}] = undefined;
          }
        } else {
          newResult[${k}] = ${id}.value;
        }
        
      `);
      } else if (!isOptionalIn) {
        doc.write(`
        const ${id}_present = ${k} in input;
        if (${id}.issues.length) {
          payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
            ...iss,
            path: iss.path ? [${k}, ...iss.path] : [${k}]
          })));
        }
        if (!${id}_present && !${id}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${k}]
          });
        }

        if (${id}_present) {
          if (${id}.value === undefined) {
            newResult[${k}] = undefined;
          } else {
            newResult[${k}] = ${id}.value;
          }
        }

      `);
      } else {
        doc.write(`
        if (${id}.issues.length) {
          payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
            ...iss,
            path: iss.path ? [${k}, ...iss.path] : [${k}]
          })));
        }
        
        if (${id}.value === undefined) {
          if (${k} in input) {
            newResult[${k}] = undefined;
          }
        } else {
          newResult[${k}] = ${id}.value;
        }
        
      `);
      }
    }
    doc.write(`payload.value = newResult;`);
    doc.write(`return payload;`);
    const fn = doc.compile();
    return (payload, ctx) => fn(shape, payload, ctx);
  };
  let fastpass;
  const isObject2 = isObject;
  const jit = !globalConfig.jitless;
  const allowsEval2 = allowsEval;
  const fastEnabled = jit && allowsEval2.value;
  const catchall = def.catchall;
  let value;
  inst._zod.parse = (payload, ctx) => {
    value ?? (value = _normalized.value);
    const input = payload.value;
    if (!isObject2(input)) {
      payload.issues.push({
        expected: "object",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    if (jit && fastEnabled && ctx?.async === false && ctx.jitless !== true) {
      if (!fastpass)
        fastpass = generateFastpass(def.shape);
      payload = fastpass(payload, ctx);
      if (!catchall)
        return payload;
      return handleCatchall([], input, payload, ctx, value, inst);
    }
    return superParse(payload, ctx);
  };
});
function handleUnionResults(results, final, inst, ctx) {
  for (const result of results) {
    if (result.issues.length === 0) {
      final.value = result.value;
      return final;
    }
  }
  const nonaborted = results.filter((r) => !aborted(r));
  if (nonaborted.length === 1) {
    final.value = nonaborted[0].value;
    return nonaborted[0];
  }
  final.issues.push({
    code: "invalid_union",
    input: final.value,
    inst,
    errors: results.map((result) => result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  });
  return final;
}
var $ZodUnion = /* @__PURE__ */ $constructor("$ZodUnion", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "optin", () => def.options.some((o) => o._zod.optin === "optional") ? "optional" : undefined);
  defineLazy(inst._zod, "optout", () => def.options.some((o) => o._zod.optout === "optional") ? "optional" : undefined);
  defineLazy(inst._zod, "values", () => {
    if (def.options.every((o) => o._zod.values)) {
      return new Set(def.options.flatMap((option) => Array.from(option._zod.values)));
    }
    return;
  });
  defineLazy(inst._zod, "pattern", () => {
    if (def.options.every((o) => o._zod.pattern)) {
      const patterns = def.options.map((o) => o._zod.pattern);
      return new RegExp(`^(${patterns.map((p) => cleanRegex(p.source)).join("|")})$`);
    }
    return;
  });
  const first = def.options.length === 1 ? def.options[0]._zod.run : null;
  inst._zod.parse = (payload, ctx) => {
    if (first) {
      return first(payload, ctx);
    }
    let async = false;
    const results = [];
    for (const option of def.options) {
      const result = option._zod.run({
        value: payload.value,
        issues: []
      }, ctx);
      if (result instanceof Promise) {
        results.push(result);
        async = true;
      } else {
        if (result.issues.length === 0)
          return result;
        results.push(result);
      }
    }
    if (!async)
      return handleUnionResults(results, payload, inst, ctx);
    return Promise.all(results).then((results) => {
      return handleUnionResults(results, payload, inst, ctx);
    });
  };
});
var $ZodIntersection = /* @__PURE__ */ $constructor("$ZodIntersection", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    const left = def.left._zod.run({ value: input, issues: [] }, ctx);
    const right = def.right._zod.run({ value: input, issues: [] }, ctx);
    const async = left instanceof Promise || right instanceof Promise;
    if (async) {
      return Promise.all([left, right]).then(([left, right]) => {
        return handleIntersectionResults(payload, left, right);
      });
    }
    return handleIntersectionResults(payload, left, right);
  };
});
function mergeValues(a, b) {
  if (a === b) {
    return { valid: true, data: a };
  }
  if (a instanceof Date && b instanceof Date && +a === +b) {
    return { valid: true, data: a };
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const bKeys = Object.keys(b);
    const sharedKeys = Object.keys(a).filter((key) => bKeys.indexOf(key) !== -1);
    const newObj = { ...a, ...b };
    for (const key of sharedKeys) {
      const sharedValue = mergeValues(a[key], b[key]);
      if (!sharedValue.valid) {
        return {
          valid: false,
          mergeErrorPath: [key, ...sharedValue.mergeErrorPath]
        };
      }
      newObj[key] = sharedValue.data;
    }
    return { valid: true, data: newObj };
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) {
      return { valid: false, mergeErrorPath: [] };
    }
    const newArray = [];
    for (let index = 0;index < a.length; index++) {
      const itemA = a[index];
      const itemB = b[index];
      const sharedValue = mergeValues(itemA, itemB);
      if (!sharedValue.valid) {
        return {
          valid: false,
          mergeErrorPath: [index, ...sharedValue.mergeErrorPath]
        };
      }
      newArray.push(sharedValue.data);
    }
    return { valid: true, data: newArray };
  }
  return { valid: false, mergeErrorPath: [] };
}
function handleIntersectionResults(result, left, right) {
  const unrecKeys = new Map;
  let unrecIssue;
  for (const iss of left.issues) {
    if (iss.code === "unrecognized_keys") {
      unrecIssue ?? (unrecIssue = iss);
      for (const k of iss.keys) {
        if (!unrecKeys.has(k))
          unrecKeys.set(k, {});
        unrecKeys.get(k).l = true;
      }
    } else {
      result.issues.push(iss);
    }
  }
  for (const iss of right.issues) {
    if (iss.code === "unrecognized_keys") {
      for (const k of iss.keys) {
        if (!unrecKeys.has(k))
          unrecKeys.set(k, {});
        unrecKeys.get(k).r = true;
      }
    } else {
      result.issues.push(iss);
    }
  }
  const bothKeys = [...unrecKeys].filter(([, f]) => f.l && f.r).map(([k]) => k);
  if (bothKeys.length && unrecIssue) {
    result.issues.push({ ...unrecIssue, keys: bothKeys });
  }
  if (aborted(result))
    return result;
  const merged = mergeValues(left.value, right.value);
  if (!merged.valid) {
    throw new Error(`Unmergable intersection. Error path: ` + `${JSON.stringify(merged.mergeErrorPath)}`);
  }
  result.value = merged.data;
  return result;
}
var $ZodRecord = /* @__PURE__ */ $constructor("$ZodRecord", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    if (!isPlainObject(input)) {
      payload.issues.push({
        expected: "record",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    const proms = [];
    const values = def.keyType._zod.values;
    if (values) {
      payload.value = {};
      const recordKeys = new Set;
      for (const key of values) {
        if (typeof key === "string" || typeof key === "number" || typeof key === "symbol") {
          recordKeys.add(typeof key === "number" ? key.toString() : key);
          const keyResult = def.keyType._zod.run({ value: key, issues: [] }, ctx);
          if (keyResult instanceof Promise) {
            throw new Error("Async schemas not supported in object keys currently");
          }
          if (keyResult.issues.length) {
            payload.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config())),
              input: key,
              path: [key],
              inst
            });
            continue;
          }
          const outKey = keyResult.value;
          const result = def.valueType._zod.run({ value: input[key], issues: [] }, ctx);
          if (result instanceof Promise) {
            proms.push(result.then((result) => {
              if (result.issues.length) {
                payload.issues.push(...prefixIssues(key, result.issues));
              }
              payload.value[outKey] = result.value;
            }));
          } else {
            if (result.issues.length) {
              payload.issues.push(...prefixIssues(key, result.issues));
            }
            payload.value[outKey] = result.value;
          }
        }
      }
      let unrecognized;
      for (const key in input) {
        if (!recordKeys.has(key)) {
          unrecognized = unrecognized ?? [];
          unrecognized.push(key);
        }
      }
      if (unrecognized && unrecognized.length > 0) {
        payload.issues.push({
          code: "unrecognized_keys",
          input,
          inst,
          keys: unrecognized
        });
      }
    } else {
      payload.value = {};
      for (const key of Reflect.ownKeys(input)) {
        if (key === "__proto__")
          continue;
        if (!Object.prototype.propertyIsEnumerable.call(input, key))
          continue;
        let keyResult = def.keyType._zod.run({ value: key, issues: [] }, ctx);
        if (keyResult instanceof Promise) {
          throw new Error("Async schemas not supported in object keys currently");
        }
        const checkNumericKey = typeof key === "string" && number.test(key) && keyResult.issues.length;
        if (checkNumericKey) {
          const retryResult = def.keyType._zod.run({ value: Number(key), issues: [] }, ctx);
          if (retryResult instanceof Promise) {
            throw new Error("Async schemas not supported in object keys currently");
          }
          if (retryResult.issues.length === 0) {
            keyResult = retryResult;
          }
        }
        if (keyResult.issues.length) {
          if (def.mode === "loose") {
            payload.value[key] = input[key];
          } else {
            payload.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config())),
              input: key,
              path: [key],
              inst
            });
          }
          continue;
        }
        const result = def.valueType._zod.run({ value: input[key], issues: [] }, ctx);
        if (result instanceof Promise) {
          proms.push(result.then((result) => {
            if (result.issues.length) {
              payload.issues.push(...prefixIssues(key, result.issues));
            }
            payload.value[keyResult.value] = result.value;
          }));
        } else {
          if (result.issues.length) {
            payload.issues.push(...prefixIssues(key, result.issues));
          }
          payload.value[keyResult.value] = result.value;
        }
      }
    }
    if (proms.length) {
      return Promise.all(proms).then(() => payload);
    }
    return payload;
  };
});
var $ZodEnum = /* @__PURE__ */ $constructor("$ZodEnum", (inst, def) => {
  $ZodType.init(inst, def);
  const values = getEnumValues(def.entries);
  const valuesSet = new Set(values);
  inst._zod.values = valuesSet;
  inst._zod.pattern = new RegExp(`^(${values.filter((k) => propertyKeyTypes.has(typeof k)).map((o) => typeof o === "string" ? escapeRegex(o) : o.toString()).join("|")})$`);
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (valuesSet.has(input)) {
      return payload;
    }
    payload.issues.push({
      code: "invalid_value",
      values,
      input,
      inst
    });
    return payload;
  };
});
var $ZodLiteral = /* @__PURE__ */ $constructor("$ZodLiteral", (inst, def) => {
  $ZodType.init(inst, def);
  if (def.values.length === 0) {
    throw new Error("Cannot create literal schema with no valid values");
  }
  const values = new Set(def.values);
  inst._zod.values = values;
  inst._zod.pattern = new RegExp(`^(${def.values.map((o) => typeof o === "string" ? escapeRegex(o) : o ? escapeRegex(o.toString()) : String(o)).join("|")})$`);
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (values.has(input)) {
      return payload;
    }
    payload.issues.push({
      code: "invalid_value",
      values: def.values,
      input,
      inst
    });
    return payload;
  };
});
var $ZodTransform = /* @__PURE__ */ $constructor("$ZodTransform", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      throw new $ZodEncodeError(inst.constructor.name);
    }
    const _out = def.transform(payload.value, payload);
    if (ctx.async) {
      const output = _out instanceof Promise ? _out : Promise.resolve(_out);
      return output.then((output) => {
        payload.value = output;
        payload.fallback = true;
        return payload;
      });
    }
    if (_out instanceof Promise) {
      throw new $ZodAsyncError;
    }
    payload.value = _out;
    payload.fallback = true;
    return payload;
  };
});
function handleOptionalResult(result, input) {
  if (input === undefined && (result.issues.length || result.fallback)) {
    return { issues: [], value: undefined };
  }
  return result;
}
var $ZodOptional = /* @__PURE__ */ $constructor("$ZodOptional", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  inst._zod.optout = "optional";
  defineLazy(inst._zod, "values", () => {
    return def.innerType._zod.values ? new Set([...def.innerType._zod.values, undefined]) : undefined;
  });
  defineLazy(inst._zod, "pattern", () => {
    const pattern = def.innerType._zod.pattern;
    return pattern ? new RegExp(`^(${cleanRegex(pattern.source)})?$`) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    if (def.innerType._zod.optin === "optional") {
      const input = payload.value;
      const result = def.innerType._zod.run(payload, ctx);
      if (result instanceof Promise)
        return result.then((r) => handleOptionalResult(r, input));
      return handleOptionalResult(result, input);
    }
    if (payload.value === undefined) {
      return payload;
    }
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodExactOptional = /* @__PURE__ */ $constructor("$ZodExactOptional", (inst, def) => {
  $ZodOptional.init(inst, def);
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  defineLazy(inst._zod, "pattern", () => def.innerType._zod.pattern);
  inst._zod.parse = (payload, ctx) => {
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodNullable = /* @__PURE__ */ $constructor("$ZodNullable", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "optin", () => def.innerType._zod.optin);
  defineLazy(inst._zod, "optout", () => def.innerType._zod.optout);
  defineLazy(inst._zod, "pattern", () => {
    const pattern = def.innerType._zod.pattern;
    return pattern ? new RegExp(`^(${cleanRegex(pattern.source)}|null)$`) : undefined;
  });
  defineLazy(inst._zod, "values", () => {
    return def.innerType._zod.values ? new Set([...def.innerType._zod.values, null]) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    if (payload.value === null)
      return payload;
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodDefault = /* @__PURE__ */ $constructor("$ZodDefault", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    if (payload.value === undefined) {
      payload.value = def.defaultValue;
      return payload;
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result) => handleDefaultResult(result, def));
    }
    return handleDefaultResult(result, def);
  };
});
function handleDefaultResult(payload, def) {
  if (payload.value === undefined) {
    payload.value = def.defaultValue;
  }
  return payload;
}
var $ZodPrefault = /* @__PURE__ */ $constructor("$ZodPrefault", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    if (payload.value === undefined) {
      payload.value = def.defaultValue;
    }
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodNonOptional = /* @__PURE__ */ $constructor("$ZodNonOptional", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "values", () => {
    const v = def.innerType._zod.values;
    return v ? new Set([...v].filter((x) => x !== undefined)) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result) => handleNonOptionalResult(result, inst));
    }
    return handleNonOptionalResult(result, inst);
  };
});
function handleNonOptionalResult(payload, inst) {
  if (!payload.issues.length && payload.value === undefined) {
    payload.issues.push({
      code: "invalid_type",
      expected: "nonoptional",
      input: payload.value,
      inst
    });
  }
  return payload;
}
var $ZodCatch = /* @__PURE__ */ $constructor("$ZodCatch", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  defineLazy(inst._zod, "optout", () => def.innerType._zod.optout);
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result) => {
        payload.value = result.value;
        if (result.issues.length) {
          payload.value = def.catchValue({
            ...payload,
            error: {
              issues: result.issues.map((iss) => finalizeIssue(iss, ctx, config()))
            },
            input: payload.value
          });
          payload.issues = [];
          payload.fallback = true;
        }
        return payload;
      });
    }
    payload.value = result.value;
    if (result.issues.length) {
      payload.value = def.catchValue({
        ...payload,
        error: {
          issues: result.issues.map((iss) => finalizeIssue(iss, ctx, config()))
        },
        input: payload.value
      });
      payload.issues = [];
      payload.fallback = true;
    }
    return payload;
  };
});
var $ZodPipe = /* @__PURE__ */ $constructor("$ZodPipe", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "values", () => def.in._zod.values);
  defineLazy(inst._zod, "optin", () => def.in._zod.optin);
  defineLazy(inst._zod, "optout", () => def.out._zod.optout);
  defineLazy(inst._zod, "propValues", () => def.in._zod.propValues);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      const right = def.out._zod.run(payload, ctx);
      if (right instanceof Promise) {
        return right.then((right) => handlePipeResult(right, def.in, ctx));
      }
      return handlePipeResult(right, def.in, ctx);
    }
    const left = def.in._zod.run(payload, ctx);
    if (left instanceof Promise) {
      return left.then((left) => handlePipeResult(left, def.out, ctx));
    }
    return handlePipeResult(left, def.out, ctx);
  };
});
function handlePipeResult(left, next, ctx) {
  if (left.issues.length) {
    left.aborted = true;
    return left;
  }
  return next._zod.run({ value: left.value, issues: left.issues, fallback: left.fallback }, ctx);
}
var $ZodReadonly = /* @__PURE__ */ $constructor("$ZodReadonly", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "propValues", () => def.innerType._zod.propValues);
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  defineLazy(inst._zod, "optin", () => def.innerType?._zod?.optin);
  defineLazy(inst._zod, "optout", () => def.innerType?._zod?.optout);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then(handleReadonlyResult);
    }
    return handleReadonlyResult(result);
  };
});
function handleReadonlyResult(payload) {
  payload.value = Object.freeze(payload.value);
  return payload;
}
var $ZodLazy = /* @__PURE__ */ $constructor("$ZodLazy", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "innerType", () => {
    const d = def;
    if (!d._cachedInner)
      d._cachedInner = def.getter();
    return d._cachedInner;
  });
  defineLazy(inst._zod, "pattern", () => inst._zod.innerType?._zod?.pattern);
  defineLazy(inst._zod, "propValues", () => inst._zod.innerType?._zod?.propValues);
  defineLazy(inst._zod, "optin", () => inst._zod.innerType?._zod?.optin ?? undefined);
  defineLazy(inst._zod, "optout", () => inst._zod.innerType?._zod?.optout ?? undefined);
  inst._zod.parse = (payload, ctx) => {
    const inner = inst._zod.innerType;
    return inner._zod.run(payload, ctx);
  };
});
var $ZodCustom = /* @__PURE__ */ $constructor("$ZodCustom", (inst, def) => {
  $ZodCheck.init(inst, def);
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _) => {
    return payload;
  };
  inst._zod.check = (payload) => {
    const input = payload.value;
    const r = def.fn(input);
    if (r instanceof Promise) {
      return r.then((r) => handleRefineResult(r, payload, input, inst));
    }
    handleRefineResult(r, payload, input, inst);
    return;
  };
});
function handleRefineResult(result, payload, input, inst) {
  if (!result) {
    const _iss = {
      code: "custom",
      input,
      inst,
      path: [...inst._zod.def.path ?? []],
      continue: !inst._zod.def.abort
    };
    if (inst._zod.def.params)
      _iss.params = inst._zod.def.params;
    payload.issues.push(issue(_iss));
  }
}
// ../node_modules/zod/v4/core/registries.js
var _a2;
var $output = Symbol("ZodOutput");
var $input = Symbol("ZodInput");

class $ZodRegistry {
  constructor() {
    this._map = new WeakMap;
    this._idmap = new Map;
  }
  add(schema, ..._meta) {
    const meta = _meta[0];
    this._map.set(schema, meta);
    if (meta && typeof meta === "object" && "id" in meta) {
      this._idmap.set(meta.id, schema);
    }
    return this;
  }
  clear() {
    this._map = new WeakMap;
    this._idmap = new Map;
    return this;
  }
  remove(schema) {
    const meta = this._map.get(schema);
    if (meta && typeof meta === "object" && "id" in meta) {
      this._idmap.delete(meta.id);
    }
    this._map.delete(schema);
    return this;
  }
  get(schema) {
    const p = schema._zod.parent;
    if (p) {
      const pm = { ...this.get(p) ?? {} };
      delete pm.id;
      const f = { ...pm, ...this._map.get(schema) };
      return Object.keys(f).length ? f : undefined;
    }
    return this._map.get(schema);
  }
  has(schema) {
    return this._map.has(schema);
  }
}
function registry() {
  return new $ZodRegistry;
}
(_a2 = globalThis).__zod_globalRegistry ?? (_a2.__zod_globalRegistry = registry());
var globalRegistry = globalThis.__zod_globalRegistry;
// ../node_modules/zod/v4/core/api.js
function _string(Class, params) {
  return new Class({
    type: "string",
    ...normalizeParams(params)
  });
}
function _email(Class, params) {
  return new Class({
    type: "string",
    format: "email",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _guid(Class, params) {
  return new Class({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _uuid(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _uuidv4(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v4",
    ...normalizeParams(params)
  });
}
function _uuidv6(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v6",
    ...normalizeParams(params)
  });
}
function _uuidv7(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v7",
    ...normalizeParams(params)
  });
}
function _url(Class, params) {
  return new Class({
    type: "string",
    format: "url",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _emoji2(Class, params) {
  return new Class({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _nanoid(Class, params) {
  return new Class({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cuid(Class, params) {
  return new Class({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cuid2(Class, params) {
  return new Class({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ulid(Class, params) {
  return new Class({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _xid(Class, params) {
  return new Class({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ksuid(Class, params) {
  return new Class({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ipv4(Class, params) {
  return new Class({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ipv6(Class, params) {
  return new Class({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cidrv4(Class, params) {
  return new Class({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cidrv6(Class, params) {
  return new Class({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _base64(Class, params) {
  return new Class({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _base64url(Class, params) {
  return new Class({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _e164(Class, params) {
  return new Class({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _jwt(Class, params) {
  return new Class({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _isoDateTime(Class, params) {
  return new Class({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: false,
    local: false,
    precision: null,
    ...normalizeParams(params)
  });
}
function _isoDate(Class, params) {
  return new Class({
    type: "string",
    format: "date",
    check: "string_format",
    ...normalizeParams(params)
  });
}
function _isoTime(Class, params) {
  return new Class({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...normalizeParams(params)
  });
}
function _isoDuration(Class, params) {
  return new Class({
    type: "string",
    format: "duration",
    check: "string_format",
    ...normalizeParams(params)
  });
}
function _number(Class, params) {
  return new Class({
    type: "number",
    checks: [],
    ...normalizeParams(params)
  });
}
function _int(Class, params) {
  return new Class({
    type: "number",
    check: "number_format",
    abort: false,
    format: "safeint",
    ...normalizeParams(params)
  });
}
function _boolean(Class, params) {
  return new Class({
    type: "boolean",
    ...normalizeParams(params)
  });
}
function _null2(Class, params) {
  return new Class({
    type: "null",
    ...normalizeParams(params)
  });
}
function _unknown(Class) {
  return new Class({
    type: "unknown"
  });
}
function _never(Class, params) {
  return new Class({
    type: "never",
    ...normalizeParams(params)
  });
}
function _lt(value, params) {
  return new $ZodCheckLessThan({
    check: "less_than",
    ...normalizeParams(params),
    value,
    inclusive: false
  });
}
function _lte(value, params) {
  return new $ZodCheckLessThan({
    check: "less_than",
    ...normalizeParams(params),
    value,
    inclusive: true
  });
}
function _gt(value, params) {
  return new $ZodCheckGreaterThan({
    check: "greater_than",
    ...normalizeParams(params),
    value,
    inclusive: false
  });
}
function _gte(value, params) {
  return new $ZodCheckGreaterThan({
    check: "greater_than",
    ...normalizeParams(params),
    value,
    inclusive: true
  });
}
function _multipleOf(value, params) {
  return new $ZodCheckMultipleOf({
    check: "multiple_of",
    ...normalizeParams(params),
    value
  });
}
function _maxLength(maximum, params) {
  const ch = new $ZodCheckMaxLength({
    check: "max_length",
    ...normalizeParams(params),
    maximum
  });
  return ch;
}
function _minLength(minimum, params) {
  return new $ZodCheckMinLength({
    check: "min_length",
    ...normalizeParams(params),
    minimum
  });
}
function _length(length, params) {
  return new $ZodCheckLengthEquals({
    check: "length_equals",
    ...normalizeParams(params),
    length
  });
}
function _regex(pattern, params) {
  return new $ZodCheckRegex({
    check: "string_format",
    format: "regex",
    ...normalizeParams(params),
    pattern
  });
}
function _lowercase(params) {
  return new $ZodCheckLowerCase({
    check: "string_format",
    format: "lowercase",
    ...normalizeParams(params)
  });
}
function _uppercase(params) {
  return new $ZodCheckUpperCase({
    check: "string_format",
    format: "uppercase",
    ...normalizeParams(params)
  });
}
function _includes(includes, params) {
  return new $ZodCheckIncludes({
    check: "string_format",
    format: "includes",
    ...normalizeParams(params),
    includes
  });
}
function _startsWith(prefix, params) {
  return new $ZodCheckStartsWith({
    check: "string_format",
    format: "starts_with",
    ...normalizeParams(params),
    prefix
  });
}
function _endsWith(suffix, params) {
  return new $ZodCheckEndsWith({
    check: "string_format",
    format: "ends_with",
    ...normalizeParams(params),
    suffix
  });
}
function _overwrite(tx) {
  return new $ZodCheckOverwrite({
    check: "overwrite",
    tx
  });
}
function _normalize(form) {
  return _overwrite((input) => input.normalize(form));
}
function _trim() {
  return _overwrite((input) => input.trim());
}
function _toLowerCase() {
  return _overwrite((input) => input.toLowerCase());
}
function _toUpperCase() {
  return _overwrite((input) => input.toUpperCase());
}
function _slugify() {
  return _overwrite((input) => slugify(input));
}
function _array(Class, element, params) {
  return new Class({
    type: "array",
    element,
    ...normalizeParams(params)
  });
}
function _refine(Class, fn, _params) {
  const schema = new Class({
    type: "custom",
    check: "custom",
    fn,
    ...normalizeParams(_params)
  });
  return schema;
}
function _superRefine(fn, params) {
  const ch = _check((payload) => {
    payload.addIssue = (issue2) => {
      if (typeof issue2 === "string") {
        payload.issues.push(issue(issue2, payload.value, ch._zod.def));
      } else {
        const _issue = issue2;
        if (_issue.fatal)
          _issue.continue = false;
        _issue.code ?? (_issue.code = "custom");
        _issue.input ?? (_issue.input = payload.value);
        _issue.inst ?? (_issue.inst = ch);
        _issue.continue ?? (_issue.continue = !ch._zod.def.abort);
        payload.issues.push(issue(_issue));
      }
    };
    return fn(payload.value, payload);
  }, params);
  return ch;
}
function _check(fn, params) {
  const ch = new $ZodCheck({
    check: "custom",
    ...normalizeParams(params)
  });
  ch._zod.check = fn;
  return ch;
}
// ../node_modules/zod/v4/core/to-json-schema.js
function initializeContext(params) {
  let target = params?.target ?? "draft-2020-12";
  if (target === "draft-4")
    target = "draft-04";
  if (target === "draft-7")
    target = "draft-07";
  return {
    processors: params.processors ?? {},
    metadataRegistry: params?.metadata ?? globalRegistry,
    target,
    unrepresentable: params?.unrepresentable ?? "throw",
    override: params?.override ?? (() => {}),
    io: params?.io ?? "output",
    counter: 0,
    seen: new Map,
    cycles: params?.cycles ?? "ref",
    reused: params?.reused ?? "inline",
    external: params?.external ?? undefined
  };
}
function process(schema, ctx, _params = { path: [], schemaPath: [] }) {
  var _a;
  const def = schema._zod.def;
  const seen = ctx.seen.get(schema);
  if (seen) {
    seen.count++;
    const isCycle = _params.schemaPath.includes(schema);
    if (isCycle) {
      seen.cycle = _params.path;
    }
    return seen.schema;
  }
  const result = { schema: {}, count: 1, cycle: undefined, path: _params.path };
  ctx.seen.set(schema, result);
  const overrideSchema = schema._zod.toJSONSchema?.();
  if (overrideSchema) {
    result.schema = overrideSchema;
  } else {
    const params = {
      ..._params,
      schemaPath: [..._params.schemaPath, schema],
      path: _params.path
    };
    if (schema._zod.processJSONSchema) {
      schema._zod.processJSONSchema(ctx, result.schema, params);
    } else {
      const _json = result.schema;
      const processor = ctx.processors[def.type];
      if (!processor) {
        throw new Error(`[toJSONSchema]: Non-representable type encountered: ${def.type}`);
      }
      processor(schema, ctx, _json, params);
    }
    const parent = schema._zod.parent;
    if (parent) {
      if (!result.ref)
        result.ref = parent;
      process(parent, ctx, params);
      ctx.seen.get(parent).isParent = true;
    }
  }
  const meta = ctx.metadataRegistry.get(schema);
  if (meta)
    Object.assign(result.schema, meta);
  if (ctx.io === "input" && isTransforming(schema)) {
    delete result.schema.examples;
    delete result.schema.default;
  }
  if (ctx.io === "input" && "_prefault" in result.schema)
    (_a = result.schema).default ?? (_a.default = result.schema._prefault);
  delete result.schema._prefault;
  const _result = ctx.seen.get(schema);
  return _result.schema;
}
function extractDefs(ctx, schema) {
  const root = ctx.seen.get(schema);
  if (!root)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const idToSchema = new Map;
  for (const entry of ctx.seen.entries()) {
    const id = ctx.metadataRegistry.get(entry[0])?.id;
    if (id) {
      const existing = idToSchema.get(id);
      if (existing && existing !== entry[0]) {
        throw new Error(`Duplicate schema id "${id}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`);
      }
      idToSchema.set(id, entry[0]);
    }
  }
  const makeURI = (entry) => {
    const defsSegment = ctx.target === "draft-2020-12" ? "$defs" : "definitions";
    if (ctx.external) {
      const externalId = ctx.external.registry.get(entry[0])?.id;
      const uriGenerator = ctx.external.uri ?? ((id) => id);
      if (externalId) {
        return { ref: uriGenerator(externalId) };
      }
      const id = entry[1].defId ?? entry[1].schema.id ?? `schema${ctx.counter++}`;
      entry[1].defId = id;
      return { defId: id, ref: `${uriGenerator("__shared")}#/${defsSegment}/${id}` };
    }
    if (entry[1] === root) {
      return { ref: "#" };
    }
    const uriPrefix = `#`;
    const defUriPrefix = `${uriPrefix}/${defsSegment}/`;
    const defId = entry[1].schema.id ?? `__schema${ctx.counter++}`;
    return { defId, ref: defUriPrefix + defId };
  };
  const extractToDef = (entry) => {
    if (entry[1].schema.$ref) {
      return;
    }
    const seen = entry[1];
    const { ref, defId } = makeURI(entry);
    seen.def = { ...seen.schema };
    if (defId)
      seen.defId = defId;
    const schema = seen.schema;
    for (const key in schema) {
      delete schema[key];
    }
    schema.$ref = ref;
  };
  if (ctx.cycles === "throw") {
    for (const entry of ctx.seen.entries()) {
      const seen = entry[1];
      if (seen.cycle) {
        throw new Error("Cycle detected: " + `#/${seen.cycle?.join("/")}/<root>` + '\n\nSet the `cycles` parameter to `"ref"` to resolve cyclical schemas with defs.');
      }
    }
  }
  for (const entry of ctx.seen.entries()) {
    const seen = entry[1];
    if (schema === entry[0]) {
      extractToDef(entry);
      continue;
    }
    if (ctx.external) {
      const ext = ctx.external.registry.get(entry[0])?.id;
      if (schema !== entry[0] && ext) {
        extractToDef(entry);
        continue;
      }
    }
    const id = ctx.metadataRegistry.get(entry[0])?.id;
    if (id) {
      extractToDef(entry);
      continue;
    }
    if (seen.cycle) {
      extractToDef(entry);
      continue;
    }
    if (seen.count > 1) {
      if (ctx.reused === "ref") {
        extractToDef(entry);
        continue;
      }
    }
  }
}
function finalize(ctx, schema) {
  const root = ctx.seen.get(schema);
  if (!root)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const flattenRef = (zodSchema) => {
    const seen = ctx.seen.get(zodSchema);
    if (seen.ref === null)
      return;
    const schema = seen.def ?? seen.schema;
    const _cached = { ...schema };
    const ref = seen.ref;
    seen.ref = null;
    if (ref) {
      flattenRef(ref);
      const refSeen = ctx.seen.get(ref);
      const refSchema = refSeen.schema;
      if (refSchema.$ref && (ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0")) {
        schema.allOf = schema.allOf ?? [];
        schema.allOf.push(refSchema);
      } else {
        Object.assign(schema, refSchema);
      }
      Object.assign(schema, _cached);
      const isParentRef = zodSchema._zod.parent === ref;
      if (isParentRef) {
        for (const key in schema) {
          if (key === "$ref" || key === "allOf")
            continue;
          if (!(key in _cached)) {
            delete schema[key];
          }
        }
      }
      if (refSchema.$ref && refSeen.def) {
        for (const key in schema) {
          if (key === "$ref" || key === "allOf")
            continue;
          if (key in refSeen.def && JSON.stringify(schema[key]) === JSON.stringify(refSeen.def[key])) {
            delete schema[key];
          }
        }
      }
    }
    const parent = zodSchema._zod.parent;
    if (parent && parent !== ref) {
      flattenRef(parent);
      const parentSeen = ctx.seen.get(parent);
      if (parentSeen?.schema.$ref) {
        schema.$ref = parentSeen.schema.$ref;
        if (parentSeen.def) {
          for (const key in schema) {
            if (key === "$ref" || key === "allOf")
              continue;
            if (key in parentSeen.def && JSON.stringify(schema[key]) === JSON.stringify(parentSeen.def[key])) {
              delete schema[key];
            }
          }
        }
      }
    }
    ctx.override({
      zodSchema,
      jsonSchema: schema,
      path: seen.path ?? []
    });
  };
  for (const entry of [...ctx.seen.entries()].reverse()) {
    flattenRef(entry[0]);
  }
  const result = {};
  if (ctx.target === "draft-2020-12") {
    result.$schema = "https://json-schema.org/draft/2020-12/schema";
  } else if (ctx.target === "draft-07") {
    result.$schema = "http://json-schema.org/draft-07/schema#";
  } else if (ctx.target === "draft-04") {
    result.$schema = "http://json-schema.org/draft-04/schema#";
  } else if (ctx.target === "openapi-3.0") {}
  if (ctx.external?.uri) {
    const id = ctx.external.registry.get(schema)?.id;
    if (!id)
      throw new Error("Schema is missing an `id` property");
    result.$id = ctx.external.uri(id);
  }
  Object.assign(result, root.def ?? root.schema);
  const rootMetaId = ctx.metadataRegistry.get(schema)?.id;
  if (rootMetaId !== undefined && result.id === rootMetaId)
    delete result.id;
  const defs = ctx.external?.defs ?? {};
  for (const entry of ctx.seen.entries()) {
    const seen = entry[1];
    if (seen.def && seen.defId) {
      if (seen.def.id === seen.defId)
        delete seen.def.id;
      defs[seen.defId] = seen.def;
    }
  }
  if (ctx.external) {} else {
    if (Object.keys(defs).length > 0) {
      if (ctx.target === "draft-2020-12") {
        result.$defs = defs;
      } else {
        result.definitions = defs;
      }
    }
  }
  try {
    const finalized = JSON.parse(JSON.stringify(result));
    Object.defineProperty(finalized, "~standard", {
      value: {
        ...schema["~standard"],
        jsonSchema: {
          input: createStandardJSONSchemaMethod(schema, "input", ctx.processors),
          output: createStandardJSONSchemaMethod(schema, "output", ctx.processors)
        }
      },
      enumerable: false,
      writable: false
    });
    return finalized;
  } catch (_err) {
    throw new Error("Error converting schema to JSON.");
  }
}
function isTransforming(_schema, _ctx) {
  const ctx = _ctx ?? { seen: new Set };
  if (ctx.seen.has(_schema))
    return false;
  ctx.seen.add(_schema);
  const def = _schema._zod.def;
  if (def.type === "transform")
    return true;
  if (def.type === "array")
    return isTransforming(def.element, ctx);
  if (def.type === "set")
    return isTransforming(def.valueType, ctx);
  if (def.type === "lazy")
    return isTransforming(def.getter(), ctx);
  if (def.type === "promise" || def.type === "optional" || def.type === "nonoptional" || def.type === "nullable" || def.type === "readonly" || def.type === "default" || def.type === "prefault") {
    return isTransforming(def.innerType, ctx);
  }
  if (def.type === "intersection") {
    return isTransforming(def.left, ctx) || isTransforming(def.right, ctx);
  }
  if (def.type === "record" || def.type === "map") {
    return isTransforming(def.keyType, ctx) || isTransforming(def.valueType, ctx);
  }
  if (def.type === "pipe") {
    if (_schema._zod.traits.has("$ZodCodec"))
      return true;
    return isTransforming(def.in, ctx) || isTransforming(def.out, ctx);
  }
  if (def.type === "object") {
    for (const key in def.shape) {
      if (isTransforming(def.shape[key], ctx))
        return true;
    }
    return false;
  }
  if (def.type === "union") {
    for (const option of def.options) {
      if (isTransforming(option, ctx))
        return true;
    }
    return false;
  }
  if (def.type === "tuple") {
    for (const item of def.items) {
      if (isTransforming(item, ctx))
        return true;
    }
    if (def.rest && isTransforming(def.rest, ctx))
      return true;
    return false;
  }
  return false;
}
var createToJSONSchemaMethod = (schema, processors = {}) => (params) => {
  const ctx = initializeContext({ ...params, processors });
  process(schema, ctx);
  extractDefs(ctx, schema);
  return finalize(ctx, schema);
};
var createStandardJSONSchemaMethod = (schema, io, processors = {}) => (params) => {
  const { libraryOptions, target } = params ?? {};
  const ctx = initializeContext({ ...libraryOptions ?? {}, target, io, processors });
  process(schema, ctx);
  extractDefs(ctx, schema);
  return finalize(ctx, schema);
};
// ../node_modules/zod/v4/core/json-schema-processors.js
var formatMap = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
};
var stringProcessor = (schema, ctx, _json, _params) => {
  const json = _json;
  json.type = "string";
  const { minimum, maximum, format, patterns, contentEncoding } = schema._zod.bag;
  if (typeof minimum === "number")
    json.minLength = minimum;
  if (typeof maximum === "number")
    json.maxLength = maximum;
  if (format) {
    json.format = formatMap[format] ?? format;
    if (json.format === "")
      delete json.format;
    if (format === "time") {
      delete json.format;
    }
  }
  if (contentEncoding)
    json.contentEncoding = contentEncoding;
  if (patterns && patterns.size > 0) {
    const regexes = [...patterns];
    if (regexes.length === 1)
      json.pattern = regexes[0].source;
    else if (regexes.length > 1) {
      json.allOf = [
        ...regexes.map((regex) => ({
          ...ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0" ? { type: "string" } : {},
          pattern: regex.source
        }))
      ];
    }
  }
};
var numberProcessor = (schema, ctx, _json, _params) => {
  const json = _json;
  const { minimum, maximum, format, multipleOf, exclusiveMaximum, exclusiveMinimum } = schema._zod.bag;
  if (typeof format === "string" && format.includes("int"))
    json.type = "integer";
  else
    json.type = "number";
  const exMin = typeof exclusiveMinimum === "number" && exclusiveMinimum >= (minimum ?? Number.NEGATIVE_INFINITY);
  const exMax = typeof exclusiveMaximum === "number" && exclusiveMaximum <= (maximum ?? Number.POSITIVE_INFINITY);
  const legacy = ctx.target === "draft-04" || ctx.target === "openapi-3.0";
  if (exMin) {
    if (legacy) {
      json.minimum = exclusiveMinimum;
      json.exclusiveMinimum = true;
    } else {
      json.exclusiveMinimum = exclusiveMinimum;
    }
  } else if (typeof minimum === "number") {
    json.minimum = minimum;
  }
  if (exMax) {
    if (legacy) {
      json.maximum = exclusiveMaximum;
      json.exclusiveMaximum = true;
    } else {
      json.exclusiveMaximum = exclusiveMaximum;
    }
  } else if (typeof maximum === "number") {
    json.maximum = maximum;
  }
  if (typeof multipleOf === "number")
    json.multipleOf = multipleOf;
};
var booleanProcessor = (_schema, _ctx, json, _params) => {
  json.type = "boolean";
};
var nullProcessor = (_schema, ctx, json, _params) => {
  if (ctx.target === "openapi-3.0") {
    json.type = "string";
    json.nullable = true;
    json.enum = [null];
  } else {
    json.type = "null";
  }
};
var neverProcessor = (_schema, _ctx, json, _params) => {
  json.not = {};
};
var unknownProcessor = (_schema, _ctx, _json, _params) => {};
var enumProcessor = (schema, _ctx, json, _params) => {
  const def = schema._zod.def;
  const values = getEnumValues(def.entries);
  if (values.every((v) => typeof v === "number"))
    json.type = "number";
  if (values.every((v) => typeof v === "string"))
    json.type = "string";
  json.enum = values;
};
var literalProcessor = (schema, ctx, json, _params) => {
  const def = schema._zod.def;
  const vals = [];
  for (const val of def.values) {
    if (val === undefined) {
      if (ctx.unrepresentable === "throw") {
        throw new Error("Literal `undefined` cannot be represented in JSON Schema");
      }
    } else if (typeof val === "bigint") {
      if (ctx.unrepresentable === "throw") {
        throw new Error("BigInt literals cannot be represented in JSON Schema");
      } else {
        vals.push(Number(val));
      }
    } else {
      vals.push(val);
    }
  }
  if (vals.length === 0) {} else if (vals.length === 1) {
    const val = vals[0];
    json.type = val === null ? "null" : typeof val;
    if (ctx.target === "draft-04" || ctx.target === "openapi-3.0") {
      json.enum = [val];
    } else {
      json.const = val;
    }
  } else {
    if (vals.every((v) => typeof v === "number"))
      json.type = "number";
    if (vals.every((v) => typeof v === "string"))
      json.type = "string";
    if (vals.every((v) => typeof v === "boolean"))
      json.type = "boolean";
    if (vals.every((v) => v === null))
      json.type = "null";
    json.enum = vals;
  }
};
var customProcessor = (_schema, ctx, _json, _params) => {
  if (ctx.unrepresentable === "throw") {
    throw new Error("Custom types cannot be represented in JSON Schema");
  }
};
var transformProcessor = (_schema, ctx, _json, _params) => {
  if (ctx.unrepresentable === "throw") {
    throw new Error("Transforms cannot be represented in JSON Schema");
  }
};
var arrayProcessor = (schema, ctx, _json, params) => {
  const json = _json;
  const def = schema._zod.def;
  const { minimum, maximum } = schema._zod.bag;
  if (typeof minimum === "number")
    json.minItems = minimum;
  if (typeof maximum === "number")
    json.maxItems = maximum;
  json.type = "array";
  json.items = process(def.element, ctx, {
    ...params,
    path: [...params.path, "items"]
  });
};
var objectProcessor = (schema, ctx, _json, params) => {
  const json = _json;
  const def = schema._zod.def;
  json.type = "object";
  json.properties = {};
  const shape = def.shape;
  for (const key in shape) {
    json.properties[key] = process(shape[key], ctx, {
      ...params,
      path: [...params.path, "properties", key]
    });
  }
  const allKeys = new Set(Object.keys(shape));
  const requiredKeys = new Set([...allKeys].filter((key) => {
    const v = def.shape[key]._zod;
    if (ctx.io === "input") {
      return v.optin === undefined;
    } else {
      return v.optout === undefined;
    }
  }));
  if (requiredKeys.size > 0) {
    json.required = Array.from(requiredKeys);
  }
  if (def.catchall?._zod.def.type === "never") {
    json.additionalProperties = false;
  } else if (!def.catchall) {
    if (ctx.io === "output")
      json.additionalProperties = false;
  } else if (def.catchall) {
    json.additionalProperties = process(def.catchall, ctx, {
      ...params,
      path: [...params.path, "additionalProperties"]
    });
  }
};
var unionProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  const isExclusive = def.inclusive === false;
  const options = def.options.map((x, i) => process(x, ctx, {
    ...params,
    path: [...params.path, isExclusive ? "oneOf" : "anyOf", i]
  }));
  if (isExclusive) {
    json.oneOf = options;
  } else {
    json.anyOf = options;
  }
};
var intersectionProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  const a = process(def.left, ctx, {
    ...params,
    path: [...params.path, "allOf", 0]
  });
  const b = process(def.right, ctx, {
    ...params,
    path: [...params.path, "allOf", 1]
  });
  const isSimpleIntersection = (val) => ("allOf" in val) && Object.keys(val).length === 1;
  const allOf = [
    ...isSimpleIntersection(a) ? a.allOf : [a],
    ...isSimpleIntersection(b) ? b.allOf : [b]
  ];
  json.allOf = allOf;
};
var recordProcessor = (schema, ctx, _json, params) => {
  const json = _json;
  const def = schema._zod.def;
  json.type = "object";
  const keyType = def.keyType;
  const keyBag = keyType._zod.bag;
  const patterns = keyBag?.patterns;
  if (def.mode === "loose" && patterns && patterns.size > 0) {
    const valueSchema = process(def.valueType, ctx, {
      ...params,
      path: [...params.path, "patternProperties", "*"]
    });
    json.patternProperties = {};
    for (const pattern of patterns) {
      json.patternProperties[pattern.source] = valueSchema;
    }
  } else {
    if (ctx.target === "draft-07" || ctx.target === "draft-2020-12") {
      json.propertyNames = process(def.keyType, ctx, {
        ...params,
        path: [...params.path, "propertyNames"]
      });
    }
    json.additionalProperties = process(def.valueType, ctx, {
      ...params,
      path: [...params.path, "additionalProperties"]
    });
  }
  const keyValues = keyType._zod.values;
  if (keyValues) {
    const validKeyValues = [...keyValues].filter((v) => typeof v === "string" || typeof v === "number");
    if (validKeyValues.length > 0) {
      json.required = validKeyValues;
    }
  }
};
var nullableProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  const inner = process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  if (ctx.target === "openapi-3.0") {
    seen.ref = def.innerType;
    json.nullable = true;
  } else {
    json.anyOf = [inner, { type: "null" }];
  }
};
var nonoptionalProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
};
var defaultProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  json.default = JSON.parse(JSON.stringify(def.defaultValue));
};
var prefaultProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  if (ctx.io === "input")
    json._prefault = JSON.parse(JSON.stringify(def.defaultValue));
};
var catchProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  let catchValue;
  try {
    catchValue = def.catchValue(undefined);
  } catch {
    throw new Error("Dynamic catch values are not supported in JSON Schema");
  }
  json.default = catchValue;
};
var pipeProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  const inIsTransform = def.in._zod.traits.has("$ZodTransform");
  const innerType = ctx.io === "input" ? inIsTransform ? def.out : def.in : def.out;
  process(innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = innerType;
};
var readonlyProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  json.readOnly = true;
};
var optionalProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
};
var lazyProcessor = (schema, ctx, _json, params) => {
  const innerType = schema._zod.innerType;
  process(innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = innerType;
};
// ../node_modules/zod/v4/classic/iso.js
var ZodISODateTime = /* @__PURE__ */ $constructor("ZodISODateTime", (inst, def) => {
  $ZodISODateTime.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function datetime2(params) {
  return _isoDateTime(ZodISODateTime, params);
}
var ZodISODate = /* @__PURE__ */ $constructor("ZodISODate", (inst, def) => {
  $ZodISODate.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function date2(params) {
  return _isoDate(ZodISODate, params);
}
var ZodISOTime = /* @__PURE__ */ $constructor("ZodISOTime", (inst, def) => {
  $ZodISOTime.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function time2(params) {
  return _isoTime(ZodISOTime, params);
}
var ZodISODuration = /* @__PURE__ */ $constructor("ZodISODuration", (inst, def) => {
  $ZodISODuration.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function duration2(params) {
  return _isoDuration(ZodISODuration, params);
}

// ../node_modules/zod/v4/classic/errors.js
var initializer2 = (inst, issues) => {
  $ZodError.init(inst, issues);
  inst.name = "ZodError";
  Object.defineProperties(inst, {
    format: {
      value: (mapper) => formatError(inst, mapper)
    },
    flatten: {
      value: (mapper) => flattenError(inst, mapper)
    },
    addIssue: {
      value: (issue) => {
        inst.issues.push(issue);
        inst.message = JSON.stringify(inst.issues, jsonStringifyReplacer, 2);
      }
    },
    addIssues: {
      value: (issues) => {
        inst.issues.push(...issues);
        inst.message = JSON.stringify(inst.issues, jsonStringifyReplacer, 2);
      }
    },
    isEmpty: {
      get() {
        return inst.issues.length === 0;
      }
    }
  });
};
var ZodRealError = /* @__PURE__ */ $constructor("ZodError", initializer2, {
  Parent: Error
});

// ../node_modules/zod/v4/classic/parse.js
var parse3 = /* @__PURE__ */ _parse(ZodRealError);
var parseAsync2 = /* @__PURE__ */ _parseAsync(ZodRealError);
var safeParse2 = /* @__PURE__ */ _safeParse(ZodRealError);
var safeParseAsync2 = /* @__PURE__ */ _safeParseAsync(ZodRealError);
var encode = /* @__PURE__ */ _encode(ZodRealError);
var decode = /* @__PURE__ */ _decode(ZodRealError);
var encodeAsync = /* @__PURE__ */ _encodeAsync(ZodRealError);
var decodeAsync = /* @__PURE__ */ _decodeAsync(ZodRealError);
var safeEncode = /* @__PURE__ */ _safeEncode(ZodRealError);
var safeDecode = /* @__PURE__ */ _safeDecode(ZodRealError);
var safeEncodeAsync = /* @__PURE__ */ _safeEncodeAsync(ZodRealError);
var safeDecodeAsync = /* @__PURE__ */ _safeDecodeAsync(ZodRealError);

// ../node_modules/zod/v4/classic/schemas.js
var _installedGroups = /* @__PURE__ */ new WeakMap;
function _installLazyMethods(inst, group, methods) {
  const proto = Object.getPrototypeOf(inst);
  let installed = _installedGroups.get(proto);
  if (!installed) {
    installed = new Set;
    _installedGroups.set(proto, installed);
  }
  if (installed.has(group))
    return;
  installed.add(group);
  for (const key in methods) {
    const fn = methods[key];
    Object.defineProperty(proto, key, {
      configurable: true,
      enumerable: false,
      get() {
        const bound = fn.bind(this);
        Object.defineProperty(this, key, {
          configurable: true,
          writable: true,
          enumerable: true,
          value: bound
        });
        return bound;
      },
      set(v) {
        Object.defineProperty(this, key, {
          configurable: true,
          writable: true,
          enumerable: true,
          value: v
        });
      }
    });
  }
}
var ZodType = /* @__PURE__ */ $constructor("ZodType", (inst, def) => {
  $ZodType.init(inst, def);
  Object.assign(inst["~standard"], {
    jsonSchema: {
      input: createStandardJSONSchemaMethod(inst, "input"),
      output: createStandardJSONSchemaMethod(inst, "output")
    }
  });
  inst.toJSONSchema = createToJSONSchemaMethod(inst, {});
  inst.def = def;
  inst.type = def.type;
  Object.defineProperty(inst, "_def", { value: def });
  inst.parse = (data, params) => parse3(inst, data, params, { callee: inst.parse });
  inst.safeParse = (data, params) => safeParse2(inst, data, params);
  inst.parseAsync = async (data, params) => parseAsync2(inst, data, params, { callee: inst.parseAsync });
  inst.safeParseAsync = async (data, params) => safeParseAsync2(inst, data, params);
  inst.spa = inst.safeParseAsync;
  inst.encode = (data, params) => encode(inst, data, params);
  inst.decode = (data, params) => decode(inst, data, params);
  inst.encodeAsync = async (data, params) => encodeAsync(inst, data, params);
  inst.decodeAsync = async (data, params) => decodeAsync(inst, data, params);
  inst.safeEncode = (data, params) => safeEncode(inst, data, params);
  inst.safeDecode = (data, params) => safeDecode(inst, data, params);
  inst.safeEncodeAsync = async (data, params) => safeEncodeAsync(inst, data, params);
  inst.safeDecodeAsync = async (data, params) => safeDecodeAsync(inst, data, params);
  _installLazyMethods(inst, "ZodType", {
    check(...chks) {
      const def = this.def;
      return this.clone(mergeDefs(def, {
        checks: [
          ...def.checks ?? [],
          ...chks.map((ch) => typeof ch === "function" ? { _zod: { check: ch, def: { check: "custom" }, onattach: [] } } : ch)
        ]
      }), { parent: true });
    },
    with(...chks) {
      return this.check(...chks);
    },
    clone(def, params) {
      return clone(this, def, params);
    },
    brand() {
      return this;
    },
    register(reg, meta) {
      reg.add(this, meta);
      return this;
    },
    refine(check, params) {
      return this.check(refine(check, params));
    },
    superRefine(refinement, params) {
      return this.check(superRefine(refinement, params));
    },
    overwrite(fn) {
      return this.check(_overwrite(fn));
    },
    optional() {
      return optional(this);
    },
    exactOptional() {
      return exactOptional(this);
    },
    nullable() {
      return nullable(this);
    },
    nullish() {
      return optional(nullable(this));
    },
    nonoptional(params) {
      return nonoptional(this, params);
    },
    array() {
      return array(this);
    },
    or(arg) {
      return union([this, arg]);
    },
    and(arg) {
      return intersection(this, arg);
    },
    transform(tx) {
      return pipe(this, transform(tx));
    },
    default(d) {
      return _default(this, d);
    },
    prefault(d) {
      return prefault(this, d);
    },
    catch(params) {
      return _catch(this, params);
    },
    pipe(target) {
      return pipe(this, target);
    },
    readonly() {
      return readonly(this);
    },
    describe(description) {
      const cl = this.clone();
      globalRegistry.add(cl, { description });
      return cl;
    },
    meta(...args) {
      if (args.length === 0)
        return globalRegistry.get(this);
      const cl = this.clone();
      globalRegistry.add(cl, args[0]);
      return cl;
    },
    isOptional() {
      return this.safeParse(undefined).success;
    },
    isNullable() {
      return this.safeParse(null).success;
    },
    apply(fn) {
      return fn(this);
    }
  });
  Object.defineProperty(inst, "description", {
    get() {
      return globalRegistry.get(inst)?.description;
    },
    configurable: true
  });
  return inst;
});
var _ZodString = /* @__PURE__ */ $constructor("_ZodString", (inst, def) => {
  $ZodString.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => stringProcessor(inst, ctx, json, params);
  const bag = inst._zod.bag;
  inst.format = bag.format ?? null;
  inst.minLength = bag.minimum ?? null;
  inst.maxLength = bag.maximum ?? null;
  _installLazyMethods(inst, "_ZodString", {
    regex(...args) {
      return this.check(_regex(...args));
    },
    includes(...args) {
      return this.check(_includes(...args));
    },
    startsWith(...args) {
      return this.check(_startsWith(...args));
    },
    endsWith(...args) {
      return this.check(_endsWith(...args));
    },
    min(...args) {
      return this.check(_minLength(...args));
    },
    max(...args) {
      return this.check(_maxLength(...args));
    },
    length(...args) {
      return this.check(_length(...args));
    },
    nonempty(...args) {
      return this.check(_minLength(1, ...args));
    },
    lowercase(params) {
      return this.check(_lowercase(params));
    },
    uppercase(params) {
      return this.check(_uppercase(params));
    },
    trim() {
      return this.check(_trim());
    },
    normalize(...args) {
      return this.check(_normalize(...args));
    },
    toLowerCase() {
      return this.check(_toLowerCase());
    },
    toUpperCase() {
      return this.check(_toUpperCase());
    },
    slugify() {
      return this.check(_slugify());
    }
  });
});
var ZodString = /* @__PURE__ */ $constructor("ZodString", (inst, def) => {
  $ZodString.init(inst, def);
  _ZodString.init(inst, def);
  inst.email = (params) => inst.check(_email(ZodEmail, params));
  inst.url = (params) => inst.check(_url(ZodURL, params));
  inst.jwt = (params) => inst.check(_jwt(ZodJWT, params));
  inst.emoji = (params) => inst.check(_emoji2(ZodEmoji, params));
  inst.guid = (params) => inst.check(_guid(ZodGUID, params));
  inst.uuid = (params) => inst.check(_uuid(ZodUUID, params));
  inst.uuidv4 = (params) => inst.check(_uuidv4(ZodUUID, params));
  inst.uuidv6 = (params) => inst.check(_uuidv6(ZodUUID, params));
  inst.uuidv7 = (params) => inst.check(_uuidv7(ZodUUID, params));
  inst.nanoid = (params) => inst.check(_nanoid(ZodNanoID, params));
  inst.guid = (params) => inst.check(_guid(ZodGUID, params));
  inst.cuid = (params) => inst.check(_cuid(ZodCUID, params));
  inst.cuid2 = (params) => inst.check(_cuid2(ZodCUID2, params));
  inst.ulid = (params) => inst.check(_ulid(ZodULID, params));
  inst.base64 = (params) => inst.check(_base64(ZodBase64, params));
  inst.base64url = (params) => inst.check(_base64url(ZodBase64URL, params));
  inst.xid = (params) => inst.check(_xid(ZodXID, params));
  inst.ksuid = (params) => inst.check(_ksuid(ZodKSUID, params));
  inst.ipv4 = (params) => inst.check(_ipv4(ZodIPv4, params));
  inst.ipv6 = (params) => inst.check(_ipv6(ZodIPv6, params));
  inst.cidrv4 = (params) => inst.check(_cidrv4(ZodCIDRv4, params));
  inst.cidrv6 = (params) => inst.check(_cidrv6(ZodCIDRv6, params));
  inst.e164 = (params) => inst.check(_e164(ZodE164, params));
  inst.datetime = (params) => inst.check(datetime2(params));
  inst.date = (params) => inst.check(date2(params));
  inst.time = (params) => inst.check(time2(params));
  inst.duration = (params) => inst.check(duration2(params));
});
function string2(params) {
  return _string(ZodString, params);
}
var ZodStringFormat = /* @__PURE__ */ $constructor("ZodStringFormat", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  _ZodString.init(inst, def);
});
var ZodEmail = /* @__PURE__ */ $constructor("ZodEmail", (inst, def) => {
  $ZodEmail.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodGUID = /* @__PURE__ */ $constructor("ZodGUID", (inst, def) => {
  $ZodGUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodUUID = /* @__PURE__ */ $constructor("ZodUUID", (inst, def) => {
  $ZodUUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodURL = /* @__PURE__ */ $constructor("ZodURL", (inst, def) => {
  $ZodURL.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodEmoji = /* @__PURE__ */ $constructor("ZodEmoji", (inst, def) => {
  $ZodEmoji.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodNanoID = /* @__PURE__ */ $constructor("ZodNanoID", (inst, def) => {
  $ZodNanoID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCUID = /* @__PURE__ */ $constructor("ZodCUID", (inst, def) => {
  $ZodCUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCUID2 = /* @__PURE__ */ $constructor("ZodCUID2", (inst, def) => {
  $ZodCUID2.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodULID = /* @__PURE__ */ $constructor("ZodULID", (inst, def) => {
  $ZodULID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodXID = /* @__PURE__ */ $constructor("ZodXID", (inst, def) => {
  $ZodXID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodKSUID = /* @__PURE__ */ $constructor("ZodKSUID", (inst, def) => {
  $ZodKSUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodIPv4 = /* @__PURE__ */ $constructor("ZodIPv4", (inst, def) => {
  $ZodIPv4.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodIPv6 = /* @__PURE__ */ $constructor("ZodIPv6", (inst, def) => {
  $ZodIPv6.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCIDRv4 = /* @__PURE__ */ $constructor("ZodCIDRv4", (inst, def) => {
  $ZodCIDRv4.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCIDRv6 = /* @__PURE__ */ $constructor("ZodCIDRv6", (inst, def) => {
  $ZodCIDRv6.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodBase64 = /* @__PURE__ */ $constructor("ZodBase64", (inst, def) => {
  $ZodBase64.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodBase64URL = /* @__PURE__ */ $constructor("ZodBase64URL", (inst, def) => {
  $ZodBase64URL.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodE164 = /* @__PURE__ */ $constructor("ZodE164", (inst, def) => {
  $ZodE164.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodJWT = /* @__PURE__ */ $constructor("ZodJWT", (inst, def) => {
  $ZodJWT.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodNumber = /* @__PURE__ */ $constructor("ZodNumber", (inst, def) => {
  $ZodNumber.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => numberProcessor(inst, ctx, json, params);
  _installLazyMethods(inst, "ZodNumber", {
    gt(value, params) {
      return this.check(_gt(value, params));
    },
    gte(value, params) {
      return this.check(_gte(value, params));
    },
    min(value, params) {
      return this.check(_gte(value, params));
    },
    lt(value, params) {
      return this.check(_lt(value, params));
    },
    lte(value, params) {
      return this.check(_lte(value, params));
    },
    max(value, params) {
      return this.check(_lte(value, params));
    },
    int(params) {
      return this.check(int(params));
    },
    safe(params) {
      return this.check(int(params));
    },
    positive(params) {
      return this.check(_gt(0, params));
    },
    nonnegative(params) {
      return this.check(_gte(0, params));
    },
    negative(params) {
      return this.check(_lt(0, params));
    },
    nonpositive(params) {
      return this.check(_lte(0, params));
    },
    multipleOf(value, params) {
      return this.check(_multipleOf(value, params));
    },
    step(value, params) {
      return this.check(_multipleOf(value, params));
    },
    finite() {
      return this;
    }
  });
  const bag = inst._zod.bag;
  inst.minValue = Math.max(bag.minimum ?? Number.NEGATIVE_INFINITY, bag.exclusiveMinimum ?? Number.NEGATIVE_INFINITY) ?? null;
  inst.maxValue = Math.min(bag.maximum ?? Number.POSITIVE_INFINITY, bag.exclusiveMaximum ?? Number.POSITIVE_INFINITY) ?? null;
  inst.isInt = (bag.format ?? "").includes("int") || Number.isSafeInteger(bag.multipleOf ?? 0.5);
  inst.isFinite = true;
  inst.format = bag.format ?? null;
});
function number2(params) {
  return _number(ZodNumber, params);
}
var ZodNumberFormat = /* @__PURE__ */ $constructor("ZodNumberFormat", (inst, def) => {
  $ZodNumberFormat.init(inst, def);
  ZodNumber.init(inst, def);
});
function int(params) {
  return _int(ZodNumberFormat, params);
}
var ZodBoolean = /* @__PURE__ */ $constructor("ZodBoolean", (inst, def) => {
  $ZodBoolean.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => booleanProcessor(inst, ctx, json, params);
});
function boolean2(params) {
  return _boolean(ZodBoolean, params);
}
var ZodNull = /* @__PURE__ */ $constructor("ZodNull", (inst, def) => {
  $ZodNull.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => nullProcessor(inst, ctx, json, params);
});
function _null3(params) {
  return _null2(ZodNull, params);
}
var ZodUnknown = /* @__PURE__ */ $constructor("ZodUnknown", (inst, def) => {
  $ZodUnknown.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => unknownProcessor(inst, ctx, json, params);
});
function unknown() {
  return _unknown(ZodUnknown);
}
var ZodNever = /* @__PURE__ */ $constructor("ZodNever", (inst, def) => {
  $ZodNever.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => neverProcessor(inst, ctx, json, params);
});
function never(params) {
  return _never(ZodNever, params);
}
var ZodArray = /* @__PURE__ */ $constructor("ZodArray", (inst, def) => {
  $ZodArray.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => arrayProcessor(inst, ctx, json, params);
  inst.element = def.element;
  _installLazyMethods(inst, "ZodArray", {
    min(n, params) {
      return this.check(_minLength(n, params));
    },
    nonempty(params) {
      return this.check(_minLength(1, params));
    },
    max(n, params) {
      return this.check(_maxLength(n, params));
    },
    length(n, params) {
      return this.check(_length(n, params));
    },
    unwrap() {
      return this.element;
    }
  });
});
function array(element, params) {
  return _array(ZodArray, element, params);
}
var ZodObject = /* @__PURE__ */ $constructor("ZodObject", (inst, def) => {
  $ZodObjectJIT.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => objectProcessor(inst, ctx, json, params);
  defineLazy(inst, "shape", () => {
    return def.shape;
  });
  _installLazyMethods(inst, "ZodObject", {
    keyof() {
      return _enum(Object.keys(this._zod.def.shape));
    },
    catchall(catchall) {
      return this.clone({ ...this._zod.def, catchall });
    },
    passthrough() {
      return this.clone({ ...this._zod.def, catchall: unknown() });
    },
    loose() {
      return this.clone({ ...this._zod.def, catchall: unknown() });
    },
    strict() {
      return this.clone({ ...this._zod.def, catchall: never() });
    },
    strip() {
      return this.clone({ ...this._zod.def, catchall: undefined });
    },
    extend(incoming) {
      return extend(this, incoming);
    },
    safeExtend(incoming) {
      return safeExtend(this, incoming);
    },
    merge(other) {
      return merge(this, other);
    },
    pick(mask) {
      return pick(this, mask);
    },
    omit(mask) {
      return omit(this, mask);
    },
    partial(...args) {
      return partial(ZodOptional, this, args[0]);
    },
    required(...args) {
      return required(ZodNonOptional, this, args[0]);
    }
  });
});
function object(shape, params) {
  const def = {
    type: "object",
    shape: shape ?? {},
    ...normalizeParams(params)
  };
  return new ZodObject(def);
}
var ZodUnion = /* @__PURE__ */ $constructor("ZodUnion", (inst, def) => {
  $ZodUnion.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => unionProcessor(inst, ctx, json, params);
  inst.options = def.options;
});
function union(options, params) {
  return new ZodUnion({
    type: "union",
    options,
    ...normalizeParams(params)
  });
}
var ZodIntersection = /* @__PURE__ */ $constructor("ZodIntersection", (inst, def) => {
  $ZodIntersection.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => intersectionProcessor(inst, ctx, json, params);
});
function intersection(left, right) {
  return new ZodIntersection({
    type: "intersection",
    left,
    right
  });
}
var ZodRecord = /* @__PURE__ */ $constructor("ZodRecord", (inst, def) => {
  $ZodRecord.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => recordProcessor(inst, ctx, json, params);
  inst.keyType = def.keyType;
  inst.valueType = def.valueType;
});
function record(keyType, valueType, params) {
  if (!valueType || !valueType._zod) {
    return new ZodRecord({
      type: "record",
      keyType: string2(),
      valueType: keyType,
      ...normalizeParams(valueType)
    });
  }
  return new ZodRecord({
    type: "record",
    keyType,
    valueType,
    ...normalizeParams(params)
  });
}
var ZodEnum = /* @__PURE__ */ $constructor("ZodEnum", (inst, def) => {
  $ZodEnum.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => enumProcessor(inst, ctx, json, params);
  inst.enum = def.entries;
  inst.options = Object.values(def.entries);
  const keys = new Set(Object.keys(def.entries));
  inst.extract = (values, params) => {
    const newEntries = {};
    for (const value of values) {
      if (keys.has(value)) {
        newEntries[value] = def.entries[value];
      } else
        throw new Error(`Key ${value} not found in enum`);
    }
    return new ZodEnum({
      ...def,
      checks: [],
      ...normalizeParams(params),
      entries: newEntries
    });
  };
  inst.exclude = (values, params) => {
    const newEntries = { ...def.entries };
    for (const value of values) {
      if (keys.has(value)) {
        delete newEntries[value];
      } else
        throw new Error(`Key ${value} not found in enum`);
    }
    return new ZodEnum({
      ...def,
      checks: [],
      ...normalizeParams(params),
      entries: newEntries
    });
  };
});
function _enum(values, params) {
  const entries = Array.isArray(values) ? Object.fromEntries(values.map((v) => [v, v])) : values;
  return new ZodEnum({
    type: "enum",
    entries,
    ...normalizeParams(params)
  });
}
var ZodLiteral = /* @__PURE__ */ $constructor("ZodLiteral", (inst, def) => {
  $ZodLiteral.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => literalProcessor(inst, ctx, json, params);
  inst.values = new Set(def.values);
  Object.defineProperty(inst, "value", {
    get() {
      if (def.values.length > 1) {
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      }
      return def.values[0];
    }
  });
});
function literal(value, params) {
  return new ZodLiteral({
    type: "literal",
    values: Array.isArray(value) ? value : [value],
    ...normalizeParams(params)
  });
}
var ZodTransform = /* @__PURE__ */ $constructor("ZodTransform", (inst, def) => {
  $ZodTransform.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => transformProcessor(inst, ctx, json, params);
  inst._zod.parse = (payload, _ctx) => {
    if (_ctx.direction === "backward") {
      throw new $ZodEncodeError(inst.constructor.name);
    }
    payload.addIssue = (issue2) => {
      if (typeof issue2 === "string") {
        payload.issues.push(issue(issue2, payload.value, def));
      } else {
        const _issue = issue2;
        if (_issue.fatal)
          _issue.continue = false;
        _issue.code ?? (_issue.code = "custom");
        _issue.input ?? (_issue.input = payload.value);
        _issue.inst ?? (_issue.inst = inst);
        payload.issues.push(issue(_issue));
      }
    };
    const output = def.transform(payload.value, payload);
    if (output instanceof Promise) {
      return output.then((output) => {
        payload.value = output;
        payload.fallback = true;
        return payload;
      });
    }
    payload.value = output;
    payload.fallback = true;
    return payload;
  };
});
function transform(fn) {
  return new ZodTransform({
    type: "transform",
    transform: fn
  });
}
var ZodOptional = /* @__PURE__ */ $constructor("ZodOptional", (inst, def) => {
  $ZodOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function optional(innerType) {
  return new ZodOptional({
    type: "optional",
    innerType
  });
}
var ZodExactOptional = /* @__PURE__ */ $constructor("ZodExactOptional", (inst, def) => {
  $ZodExactOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function exactOptional(innerType) {
  return new ZodExactOptional({
    type: "optional",
    innerType
  });
}
var ZodNullable = /* @__PURE__ */ $constructor("ZodNullable", (inst, def) => {
  $ZodNullable.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => nullableProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function nullable(innerType) {
  return new ZodNullable({
    type: "nullable",
    innerType
  });
}
var ZodDefault = /* @__PURE__ */ $constructor("ZodDefault", (inst, def) => {
  $ZodDefault.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => defaultProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
  inst.removeDefault = inst.unwrap;
});
function _default(innerType, defaultValue) {
  return new ZodDefault({
    type: "default",
    innerType,
    get defaultValue() {
      return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
    }
  });
}
var ZodPrefault = /* @__PURE__ */ $constructor("ZodPrefault", (inst, def) => {
  $ZodPrefault.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => prefaultProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function prefault(innerType, defaultValue) {
  return new ZodPrefault({
    type: "prefault",
    innerType,
    get defaultValue() {
      return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
    }
  });
}
var ZodNonOptional = /* @__PURE__ */ $constructor("ZodNonOptional", (inst, def) => {
  $ZodNonOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => nonoptionalProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function nonoptional(innerType, params) {
  return new ZodNonOptional({
    type: "nonoptional",
    innerType,
    ...normalizeParams(params)
  });
}
var ZodCatch = /* @__PURE__ */ $constructor("ZodCatch", (inst, def) => {
  $ZodCatch.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => catchProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
  inst.removeCatch = inst.unwrap;
});
function _catch(innerType, catchValue) {
  return new ZodCatch({
    type: "catch",
    innerType,
    catchValue: typeof catchValue === "function" ? catchValue : () => catchValue
  });
}
var ZodPipe = /* @__PURE__ */ $constructor("ZodPipe", (inst, def) => {
  $ZodPipe.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => pipeProcessor(inst, ctx, json, params);
  inst.in = def.in;
  inst.out = def.out;
});
function pipe(in_, out) {
  return new ZodPipe({
    type: "pipe",
    in: in_,
    out
  });
}
var ZodReadonly = /* @__PURE__ */ $constructor("ZodReadonly", (inst, def) => {
  $ZodReadonly.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => readonlyProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function readonly(innerType) {
  return new ZodReadonly({
    type: "readonly",
    innerType
  });
}
var ZodLazy = /* @__PURE__ */ $constructor("ZodLazy", (inst, def) => {
  $ZodLazy.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => lazyProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.getter();
});
function lazy(getter) {
  return new ZodLazy({
    type: "lazy",
    getter
  });
}
var ZodCustom = /* @__PURE__ */ $constructor("ZodCustom", (inst, def) => {
  $ZodCustom.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => customProcessor(inst, ctx, json, params);
});
function refine(fn, _params = {}) {
  return _refine(ZodCustom, fn, _params);
}
function superRefine(fn, params) {
  return _superRefine(fn, params);
}
function json(params) {
  const jsonSchema = lazy(() => {
    return union([string2(params), number2(), boolean2(), _null3(), array(jsonSchema), record(string2(), jsonSchema)]);
  });
  return jsonSchema;
}
// ../node_modules/@hatch/space-sdk/dist/server-contract.js
var PRIVILEGED_CONTRACT_BRAND = "@hatch/space-sdk/privileged-contract/v1";
function definePrivilegedContracts(specs) {
  const contracts = {};
  for (const [name, spec] of Object.entries(specs)) {
    contracts[name] = {
      __brand: PRIVILEGED_CONTRACT_BRAND,
      name,
      request: spec.request,
      response: spec.response,
      ...spec.capabilities !== undefined ? { capabilities: spec.capabilities } : {},
      ...spec.timeoutMs !== undefined ? { timeoutMs: spec.timeoutMs } : {}
    };
  }
  return contracts;
}
var ACTION_BRAND = "@hatch/space-sdk/action/v1";
var LEGACY_ACTION_BRAND = Symbol.for("@hatch/space-sdk/action");
function createDefineAction() {
  return function defineAction(spec) {
    return {
      __brand: ACTION_BRAND,
      request: spec.request,
      response: spec.response,
      ...spec.description !== undefined ? { description: spec.description } : {},
      ...spec.privileged !== undefined ? { privileged: spec.privileged } : {},
      handler: spec.handler
    };
  };
}
// ../node_modules/drizzle-orm/entity.js
var entityKind = Symbol.for("drizzle:entityKind");
var hasOwnEntityKind = Symbol.for("drizzle:hasOwnEntityKind");
function is(value, type) {
  if (!value || typeof value !== "object") {
    return false;
  }
  if (value instanceof type) {
    return true;
  }
  if (!Object.prototype.hasOwnProperty.call(type, entityKind)) {
    throw new Error(`Class "${type.name ?? "<unknown>"}" doesn't look like a Drizzle entity. If this is incorrect and the class is provided by Drizzle, please report this as a bug.`);
  }
  let cls = Object.getPrototypeOf(value).constructor;
  if (cls) {
    while (cls) {
      if (entityKind in cls && cls[entityKind] === type[entityKind]) {
        return true;
      }
      cls = Object.getPrototypeOf(cls);
    }
  }
  return false;
}

// ../node_modules/drizzle-orm/column.js
class Column {
  constructor(table, config) {
    this.table = table;
    this.config = config;
    this.name = config.name;
    this.keyAsName = config.keyAsName;
    this.notNull = config.notNull;
    this.default = config.default;
    this.defaultFn = config.defaultFn;
    this.onUpdateFn = config.onUpdateFn;
    this.hasDefault = config.hasDefault;
    this.primary = config.primaryKey;
    this.isUnique = config.isUnique;
    this.uniqueName = config.uniqueName;
    this.uniqueType = config.uniqueType;
    this.dataType = config.dataType;
    this.columnType = config.columnType;
    this.generated = config.generated;
    this.generatedIdentity = config.generatedIdentity;
  }
  static [entityKind] = "Column";
  name;
  keyAsName;
  primary;
  notNull;
  default;
  defaultFn;
  onUpdateFn;
  hasDefault;
  isUnique;
  uniqueName;
  uniqueType;
  dataType;
  columnType;
  enumValues = undefined;
  generated = undefined;
  generatedIdentity = undefined;
  config;
  mapFromDriverValue(value) {
    return value;
  }
  mapToDriverValue(value) {
    return value;
  }
  shouldDisableInsert() {
    return this.config.generated !== undefined && this.config.generated.type !== "byDefault";
  }
}

// ../node_modules/drizzle-orm/column-builder.js
class ColumnBuilder {
  static [entityKind] = "ColumnBuilder";
  config;
  constructor(name, dataType, columnType) {
    this.config = {
      name,
      keyAsName: name === "",
      notNull: false,
      default: undefined,
      hasDefault: false,
      primaryKey: false,
      isUnique: false,
      uniqueName: undefined,
      uniqueType: undefined,
      dataType,
      columnType,
      generated: undefined
    };
  }
  $type() {
    return this;
  }
  notNull() {
    this.config.notNull = true;
    return this;
  }
  default(value) {
    this.config.default = value;
    this.config.hasDefault = true;
    return this;
  }
  $defaultFn(fn) {
    this.config.defaultFn = fn;
    this.config.hasDefault = true;
    return this;
  }
  $default = this.$defaultFn;
  $onUpdateFn(fn) {
    this.config.onUpdateFn = fn;
    this.config.hasDefault = true;
    return this;
  }
  $onUpdate = this.$onUpdateFn;
  primaryKey() {
    this.config.primaryKey = true;
    this.config.notNull = true;
    return this;
  }
  setName(name) {
    if (this.config.name !== "")
      return;
    this.config.name = name;
  }
}

// ../node_modules/drizzle-orm/table.utils.js
var TableName = Symbol.for("drizzle:Name");

// ../node_modules/drizzle-orm/tracing-utils.js
function iife(fn, ...args) {
  return fn(...args);
}

// ../node_modules/drizzle-orm/pg-core/columns/enum.js
var isPgEnumSym = Symbol.for("drizzle:isPgEnum");
function isPgEnum(obj) {
  return !!obj && typeof obj === "function" && isPgEnumSym in obj && obj[isPgEnumSym] === true;
}

// ../node_modules/drizzle-orm/subquery.js
class Subquery {
  static [entityKind] = "Subquery";
  constructor(sql, fields, alias, isWith = false, usedTables = []) {
    this._ = {
      brand: "Subquery",
      sql,
      selectedFields: fields,
      alias,
      isWith,
      usedTables
    };
  }
}

// ../node_modules/drizzle-orm/version.js
var version2 = "0.45.2";

// ../node_modules/drizzle-orm/tracing.js
var otel;
var rawTracer;
var tracer = {
  startActiveSpan(name, fn) {
    if (!otel) {
      return fn();
    }
    if (!rawTracer) {
      rawTracer = otel.trace.getTracer("drizzle-orm", version2);
    }
    return iife((otel2, rawTracer2) => rawTracer2.startActiveSpan(name, (span) => {
      try {
        return fn(span);
      } catch (e) {
        span.setStatus({
          code: otel2.SpanStatusCode.ERROR,
          message: e instanceof Error ? e.message : "Unknown error"
        });
        throw e;
      } finally {
        span.end();
      }
    }), otel, rawTracer);
  }
};

// ../node_modules/drizzle-orm/view-common.js
var ViewBaseConfig = Symbol.for("drizzle:ViewBaseConfig");

// ../node_modules/drizzle-orm/table.js
var Schema = Symbol.for("drizzle:Schema");
var Columns = Symbol.for("drizzle:Columns");
var ExtraConfigColumns = Symbol.for("drizzle:ExtraConfigColumns");
var OriginalName = Symbol.for("drizzle:OriginalName");
var BaseName = Symbol.for("drizzle:BaseName");
var IsAlias = Symbol.for("drizzle:IsAlias");
var ExtraConfigBuilder = Symbol.for("drizzle:ExtraConfigBuilder");
var IsDrizzleTable = Symbol.for("drizzle:IsDrizzleTable");

class Table {
  static [entityKind] = "Table";
  static Symbol = {
    Name: TableName,
    Schema,
    OriginalName,
    Columns,
    ExtraConfigColumns,
    BaseName,
    IsAlias,
    ExtraConfigBuilder
  };
  [TableName];
  [OriginalName];
  [Schema];
  [Columns];
  [ExtraConfigColumns];
  [BaseName];
  [IsAlias] = false;
  [IsDrizzleTable] = true;
  [ExtraConfigBuilder] = undefined;
  constructor(name, schema, baseName) {
    this[TableName] = this[OriginalName] = name;
    this[Schema] = schema;
    this[BaseName] = baseName;
  }
}

// ../node_modules/drizzle-orm/sql/sql.js
function isSQLWrapper(value) {
  return value !== null && value !== undefined && typeof value.getSQL === "function";
}
function mergeQueries(queries) {
  const result = { sql: "", params: [] };
  for (const query of queries) {
    result.sql += query.sql;
    result.params.push(...query.params);
    if (query.typings?.length) {
      if (!result.typings) {
        result.typings = [];
      }
      result.typings.push(...query.typings);
    }
  }
  return result;
}

class StringChunk {
  static [entityKind] = "StringChunk";
  value;
  constructor(value) {
    this.value = Array.isArray(value) ? value : [value];
  }
  getSQL() {
    return new SQL([this]);
  }
}

class SQL {
  constructor(queryChunks) {
    this.queryChunks = queryChunks;
    for (const chunk of queryChunks) {
      if (is(chunk, Table)) {
        const schemaName = chunk[Table.Symbol.Schema];
        this.usedTables.push(schemaName === undefined ? chunk[Table.Symbol.Name] : schemaName + "." + chunk[Table.Symbol.Name]);
      }
    }
  }
  static [entityKind] = "SQL";
  decoder = noopDecoder;
  shouldInlineParams = false;
  usedTables = [];
  append(query) {
    this.queryChunks.push(...query.queryChunks);
    return this;
  }
  toQuery(config) {
    return tracer.startActiveSpan("drizzle.buildSQL", (span) => {
      const query = this.buildQueryFromSourceParams(this.queryChunks, config);
      span?.setAttributes({
        "drizzle.query.text": query.sql,
        "drizzle.query.params": JSON.stringify(query.params)
      });
      return query;
    });
  }
  buildQueryFromSourceParams(chunks, _config) {
    const config = Object.assign({}, _config, {
      inlineParams: _config.inlineParams || this.shouldInlineParams,
      paramStartIndex: _config.paramStartIndex || { value: 0 }
    });
    const {
      casing,
      escapeName,
      escapeParam,
      prepareTyping,
      inlineParams,
      paramStartIndex
    } = config;
    return mergeQueries(chunks.map((chunk) => {
      if (is(chunk, StringChunk)) {
        return { sql: chunk.value.join(""), params: [] };
      }
      if (is(chunk, Name)) {
        return { sql: escapeName(chunk.value), params: [] };
      }
      if (chunk === undefined) {
        return { sql: "", params: [] };
      }
      if (Array.isArray(chunk)) {
        const result = [new StringChunk("(")];
        for (const [i, p] of chunk.entries()) {
          result.push(p);
          if (i < chunk.length - 1) {
            result.push(new StringChunk(", "));
          }
        }
        result.push(new StringChunk(")"));
        return this.buildQueryFromSourceParams(result, config);
      }
      if (is(chunk, SQL)) {
        return this.buildQueryFromSourceParams(chunk.queryChunks, {
          ...config,
          inlineParams: inlineParams || chunk.shouldInlineParams
        });
      }
      if (is(chunk, Table)) {
        const schemaName = chunk[Table.Symbol.Schema];
        const tableName = chunk[Table.Symbol.Name];
        return {
          sql: schemaName === undefined || chunk[IsAlias] ? escapeName(tableName) : escapeName(schemaName) + "." + escapeName(tableName),
          params: []
        };
      }
      if (is(chunk, Column)) {
        const columnName = casing.getColumnCasing(chunk);
        if (_config.invokeSource === "indexes") {
          return { sql: escapeName(columnName), params: [] };
        }
        const schemaName = chunk.table[Table.Symbol.Schema];
        return {
          sql: chunk.table[IsAlias] || schemaName === undefined ? escapeName(chunk.table[Table.Symbol.Name]) + "." + escapeName(columnName) : escapeName(schemaName) + "." + escapeName(chunk.table[Table.Symbol.Name]) + "." + escapeName(columnName),
          params: []
        };
      }
      if (is(chunk, View)) {
        const schemaName = chunk[ViewBaseConfig].schema;
        const viewName = chunk[ViewBaseConfig].name;
        return {
          sql: schemaName === undefined || chunk[ViewBaseConfig].isAlias ? escapeName(viewName) : escapeName(schemaName) + "." + escapeName(viewName),
          params: []
        };
      }
      if (is(chunk, Param)) {
        if (is(chunk.value, Placeholder)) {
          return { sql: escapeParam(paramStartIndex.value++, chunk), params: [chunk], typings: ["none"] };
        }
        const mappedValue = chunk.value === null ? null : chunk.encoder.mapToDriverValue(chunk.value);
        if (is(mappedValue, SQL)) {
          return this.buildQueryFromSourceParams([mappedValue], config);
        }
        if (inlineParams) {
          return { sql: this.mapInlineParam(mappedValue, config), params: [] };
        }
        let typings = ["none"];
        if (prepareTyping) {
          typings = [prepareTyping(chunk.encoder)];
        }
        return { sql: escapeParam(paramStartIndex.value++, mappedValue), params: [mappedValue], typings };
      }
      if (is(chunk, Placeholder)) {
        return { sql: escapeParam(paramStartIndex.value++, chunk), params: [chunk], typings: ["none"] };
      }
      if (is(chunk, SQL.Aliased) && chunk.fieldAlias !== undefined) {
        return { sql: escapeName(chunk.fieldAlias), params: [] };
      }
      if (is(chunk, Subquery)) {
        if (chunk._.isWith) {
          return { sql: escapeName(chunk._.alias), params: [] };
        }
        return this.buildQueryFromSourceParams([
          new StringChunk("("),
          chunk._.sql,
          new StringChunk(") "),
          new Name(chunk._.alias)
        ], config);
      }
      if (isPgEnum(chunk)) {
        if (chunk.schema) {
          return { sql: escapeName(chunk.schema) + "." + escapeName(chunk.enumName), params: [] };
        }
        return { sql: escapeName(chunk.enumName), params: [] };
      }
      if (isSQLWrapper(chunk)) {
        if (chunk.shouldOmitSQLParens?.()) {
          return this.buildQueryFromSourceParams([chunk.getSQL()], config);
        }
        return this.buildQueryFromSourceParams([
          new StringChunk("("),
          chunk.getSQL(),
          new StringChunk(")")
        ], config);
      }
      if (inlineParams) {
        return { sql: this.mapInlineParam(chunk, config), params: [] };
      }
      return { sql: escapeParam(paramStartIndex.value++, chunk), params: [chunk], typings: ["none"] };
    }));
  }
  mapInlineParam(chunk, { escapeString }) {
    if (chunk === null) {
      return "null";
    }
    if (typeof chunk === "number" || typeof chunk === "boolean") {
      return chunk.toString();
    }
    if (typeof chunk === "string") {
      return escapeString(chunk);
    }
    if (typeof chunk === "object") {
      const mappedValueAsString = chunk.toString();
      if (mappedValueAsString === "[object Object]") {
        return escapeString(JSON.stringify(chunk));
      }
      return escapeString(mappedValueAsString);
    }
    throw new Error("Unexpected param value: " + chunk);
  }
  getSQL() {
    return this;
  }
  as(alias) {
    if (alias === undefined) {
      return this;
    }
    return new SQL.Aliased(this, alias);
  }
  mapWith(decoder) {
    this.decoder = typeof decoder === "function" ? { mapFromDriverValue: decoder } : decoder;
    return this;
  }
  inlineParams() {
    this.shouldInlineParams = true;
    return this;
  }
  if(condition) {
    return condition ? this : undefined;
  }
}

class Name {
  constructor(value) {
    this.value = value;
  }
  static [entityKind] = "Name";
  brand;
  getSQL() {
    return new SQL([this]);
  }
}
function isDriverValueEncoder(value) {
  return typeof value === "object" && value !== null && "mapToDriverValue" in value && typeof value.mapToDriverValue === "function";
}
var noopDecoder = {
  mapFromDriverValue: (value) => value
};
var noopEncoder = {
  mapToDriverValue: (value) => value
};
var noopMapper = {
  ...noopDecoder,
  ...noopEncoder
};

class Param {
  constructor(value, encoder = noopEncoder) {
    this.value = value;
    this.encoder = encoder;
  }
  static [entityKind] = "Param";
  brand;
  getSQL() {
    return new SQL([this]);
  }
}
function sql(strings, ...params) {
  const queryChunks = [];
  if (params.length > 0 || strings.length > 0 && strings[0] !== "") {
    queryChunks.push(new StringChunk(strings[0]));
  }
  for (const [paramIndex, param2] of params.entries()) {
    queryChunks.push(param2, new StringChunk(strings[paramIndex + 1]));
  }
  return new SQL(queryChunks);
}
((sql2) => {
  function empty() {
    return new SQL([]);
  }
  sql2.empty = empty;
  function fromList(list) {
    return new SQL(list);
  }
  sql2.fromList = fromList;
  function raw(str) {
    return new SQL([new StringChunk(str)]);
  }
  sql2.raw = raw;
  function join(chunks, separator) {
    const result = [];
    for (const [i, chunk] of chunks.entries()) {
      if (i > 0 && separator !== undefined) {
        result.push(separator);
      }
      result.push(chunk);
    }
    return new SQL(result);
  }
  sql2.join = join;
  function identifier(value) {
    return new Name(value);
  }
  sql2.identifier = identifier;
  function placeholder2(name2) {
    return new Placeholder(name2);
  }
  sql2.placeholder = placeholder2;
  function param2(value, encoder) {
    return new Param(value, encoder);
  }
  sql2.param = param2;
})(sql || (sql = {}));
((SQL2) => {

  class Aliased {
    constructor(sql2, fieldAlias) {
      this.sql = sql2;
      this.fieldAlias = fieldAlias;
    }
    static [entityKind] = "SQL.Aliased";
    isSelectionField = false;
    getSQL() {
      return this.sql;
    }
    clone() {
      return new Aliased(this.sql, this.fieldAlias);
    }
  }
  SQL2.Aliased = Aliased;
})(SQL || (SQL = {}));

class Placeholder {
  constructor(name2) {
    this.name = name2;
  }
  static [entityKind] = "Placeholder";
  getSQL() {
    return new SQL([this]);
  }
}
var IsDrizzleView = Symbol.for("drizzle:IsDrizzleView");

class View {
  static [entityKind] = "View";
  [ViewBaseConfig];
  [IsDrizzleView] = true;
  constructor({ name: name2, schema, selectedFields, query }) {
    this[ViewBaseConfig] = {
      name: name2,
      originalName: name2,
      schema,
      selectedFields,
      query,
      isExisting: !query,
      isAlias: false
    };
  }
  getSQL() {
    return new SQL([this]);
  }
}
Column.prototype.getSQL = function() {
  return new SQL([this]);
};
Table.prototype.getSQL = function() {
  return new SQL([this]);
};
Subquery.prototype.getSQL = function() {
  return new SQL([this]);
};

// ../node_modules/drizzle-orm/utils.js
function getColumnNameAndConfig(a, b) {
  return {
    name: typeof a === "string" && a.length > 0 ? a : "",
    config: typeof a === "object" ? a : b
  };
}
var textDecoder = typeof TextDecoder === "undefined" ? null : new TextDecoder;

// ../node_modules/drizzle-orm/sql/expressions/conditions.js
function bindIfParam(value, column) {
  if (isDriverValueEncoder(column) && !isSQLWrapper(value) && !is(value, Param) && !is(value, Placeholder) && !is(value, Column) && !is(value, Table) && !is(value, View)) {
    return new Param(value, column);
  }
  return value;
}
var eq = (left, right) => {
  return sql`${left} = ${bindIfParam(right, left)}`;
};
function and(...unfilteredConditions) {
  const conditions = unfilteredConditions.filter((c) => c !== undefined);
  if (conditions.length === 0) {
    return;
  }
  if (conditions.length === 1) {
    return new SQL(conditions);
  }
  return new SQL([
    new StringChunk("("),
    sql.join(conditions, new StringChunk(" and ")),
    new StringChunk(")")
  ]);
}
function or(...unfilteredConditions) {
  const conditions = unfilteredConditions.filter((c) => c !== undefined);
  if (conditions.length === 0) {
    return;
  }
  if (conditions.length === 1) {
    return new SQL(conditions);
  }
  return new SQL([
    new StringChunk("("),
    sql.join(conditions, new StringChunk(" or ")),
    new StringChunk(")")
  ]);
}
function inArray(column, values) {
  if (Array.isArray(values)) {
    if (values.length === 0) {
      return sql`false`;
    }
    return sql`${column} in ${values.map((v) => bindIfParam(v, column))}`;
  }
  return sql`${column} in ${bindIfParam(values, column)}`;
}
function isNull(value) {
  return sql`${value} is null`;
}
function isNotNull(value) {
  return sql`${value} is not null`;
}

// ../node_modules/drizzle-orm/sql/expressions/select.js
function asc(column) {
  return sql`${column} asc`;
}
function desc(column) {
  return sql`${column} desc`;
}

// ../node_modules/@hatch/space-sdk/dist/saved_product_lists.js
var SAVED_PRODUCT_LISTS_OWNER_ONLY_CODE = "saved_product_lists_owner_only";
var SAVED_PRODUCT_LISTS_UNAVAILABLE_BRAND = "@hatch/space-sdk/SavedProductListsUnavailableError/v1";

class SavedProductListsUnavailableError extends Error {
  __brand = SAVED_PRODUCT_LISTS_UNAVAILABLE_BRAND;
  code = SAVED_PRODUCT_LISTS_OWNER_ONLY_CODE;
  constructor(message = "Live saved products are available only to the Space owner", options) {
    super(message, options);
    this.name = "SavedProductListsUnavailableError";
  }
  static is(value) {
    if (value instanceof SavedProductListsUnavailableError)
      return true;
    return typeof value === "object" && value !== null && value.__brand === SAVED_PRODUCT_LISTS_UNAVAILABLE_BRAND;
  }
}
var CHECKED_FIELDS = ["name", "price", "sale_price", "currency"];
function sameSave(a, b) {
  return a.product.citation_id !== undefined && a.product.citation_id === b.product.citation_id && a.product.url === b.product.url && a.savedAt !== null && a.savedAt === b.savedAt;
}
function mergeSavedProductListsCache(previous, next) {
  if (!previous)
    return next;
  return {
    lists: next.lists.map((list) => {
      const earlier = previous.lists.find((candidate) => candidate.list === list.list);
      if (!earlier)
        return list;
      return {
        ...list,
        items: list.items.map((item) => {
          if (item.product.type !== "catalog" || item.price !== "saved" && item.price !== "refreshing") {
            return item;
          }
          const checked = earlier.items.find((candidate) => (candidate.price === "current" || candidate.price === "cached") && sameSave(candidate, item));
          if (!checked)
            return item;
          const product = { ...item.product };
          for (const field of CHECKED_FIELDS) {
            if (checked.product[field] === undefined)
              delete product[field];
            else
              product[field] = checked.product[field];
          }
          return { ...item, product, price: "cached" };
        })
      };
    })
  };
}

// ../node_modules/@hatch/space-sdk/dist/saved_products_action.js
var MAX_LISTS = 20;
var MAX_LIST_NAME_BYTES = 256;
var CACHE_TABLE = "hatch_saved_products";
var IMAGE_KEY = /^saved-products\/[0-9a-f]{64}\.img$/;
var IMAGE_CONTENT_TYPES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);
var MAX_COMMIT_ATTEMPTS = 5;
var displayMessage = string2().refine((message) => message.trim().length > 0);
var savedProductsMessagesSchema = object({
  currentPrice: displayMessage,
  lastCheckedPrice: displayMessage,
  savedPrice: displayMessage,
  snapshotNotice: displayMessage,
  unavailableNotice: displayMessage,
  ownerSharedCopyNotice: displayMessage
});
var ENGLISH_MESSAGES = {
  currentPrice: "Current price",
  lastCheckedPrice: "Last checked price",
  savedPrice: "Saved price",
  snapshotNotice: "These are the saved products from the owner's last visit; prices may have changed since.",
  unavailableNotice: "Saved products aren't available in this copy.",
  ownerSharedCopyNotice: "This is your shared copy. Open the original Space in Muse to see live saved products."
};
var SAVED_PRODUCTS_REQUEST_SCHEMA = object({}).strict();
var PRODUCT_SCHEMA = object({
  type: _enum(["catalog", "marketplace", "browser"]),
  url: string2(),
  name: string2(),
  image_url: string2().nullable().optional(),
  citation_id: string2().optional(),
  product_id: string2().optional(),
  provider: string2().optional(),
  retailer_name: string2().optional(),
  brand: string2().optional(),
  price: string2().optional(),
  sale_price: string2().optional(),
  currency: string2().optional()
}).catchall(json());
var SAVED_PRODUCTS_RESPONSE_SCHEMA = object({
  lists: array(object({
    list: string2(),
    missing: boolean2(),
    items: array(object({
      product: PRODUCT_SCHEMA,
      image: string2().nullable(),
      priceLabel: string2().nullable()
    }))
  })),
  snapshotAt: string2().nullable(),
  notice: string2().nullable()
});
function savedProductsActionFor() {
  const defineAction = createDefineAction();
  return function savedProductsAction(options) {
    const configured = options?.messages;
    const messages = configured === "en" ? ENGLISH_MESSAGES : authoredMessages(configured);
    const selection = selectionOf(options);
    return defineAction({
      request: SAVED_PRODUCTS_REQUEST_SCHEMA,
      response: SAVED_PRODUCTS_RESPONSE_SCHEMA,
      description: "Returns the owner's saved product lists for this page: live for the owner, and the owner's last saved copy for anyone else.",
      handler: (ctx) => readSavedProducts(ctx, selection, messages)
    });
  };
}
function authoredMessages(configured) {
  const result = savedProductsMessagesSchema.safeParse(configured);
  if (!result.success) {
    throw new TypeError(`savedProductsAction requires messages: "en" for an English Space or all six display messages in the Space's language`);
  }
  return result.data;
}
function selectionOf(options) {
  if (options.lists === undefined)
    return { key: "declared", lists: [] };
  const lists = [...options.lists];
  if (lists.length === 0 || lists.length > MAX_LISTS) {
    throw new TypeError("savedProductsAction takes 1 to 20 list names");
  }
  const encoder = new TextEncoder;
  for (const name of lists) {
    if (typeof name !== "string" || name.length === 0 || encoder.encode(name).length > MAX_LIST_NAME_BYTES) {
      throw new TypeError("savedProductsAction takes list names of 1 to 256 UTF-8 bytes");
    }
  }
  if (new Set(lists).size !== lists.length) {
    throw new TypeError("savedProductsAction takes unique list names");
  }
  return { key: `lists:${JSON.stringify(lists)}`, lists };
}
async function readSavedProducts(ctx, selection, messages) {
  const startedMs = Date.now();
  let live;
  try {
    live = await ctx.tool.saved_product_lists(selection.lists);
  } catch (error) {
    if (!SavedProductListsUnavailableError.is(error))
      throw error;
    return savedCopy(ctx, selection, messages);
  }
  const lists = await commitLiveRead(ctx, selection, live, startedMs);
  return {
    lists: await publicLists(ctx, lists, { live: true, messages }),
    snapshotAt: null,
    notice: null
  };
}
async function savedCopy(ctx, selection, messages) {
  const ownerCopy = ctx.viewer?.source === "cloudflare" && ctx.viewer.isOwner === true;
  const unavailable = { lists: [], snapshotAt: null, notice: ownerCopy ? messages.ownerSharedCopyNotice : messages.unavailableNotice };
  const declared = ctx.savedProductLists;
  const names = selection.lists.length === 0 ? declared : selection.lists;
  if (declared === undefined || names === undefined || names.some((name) => !declared.includes(name))) {
    return unavailable;
  }
  const db = ctx.db();
  const row = await cacheTableExists(db) ? await readRow(db, selection) : null;
  if (row === null)
    return unavailable;
  const saved = new Map(row.lists.lists.map((list) => [list.list, list]));
  const lists = names.flatMap((name) => saved.get(name) ?? []);
  if (lists.length === 0)
    return unavailable;
  return {
    lists: await publicLists(ctx, { lists }, { live: false, messages }),
    snapshotAt: row.readAt,
    notice: ownerCopy ? messages.ownerSharedCopyNotice : messages.snapshotNotice
  };
}
async function commitLiveRead(ctx, selection, live, startedMs) {
  const db = ctx.db();
  await db.run(sql`CREATE TABLE IF NOT EXISTS hatch_saved_products (
      selection TEXT PRIMARY KEY NOT NULL,
      revision INTEGER NOT NULL,
      started_ms INTEGER NOT NULL,
      read_at TEXT NOT NULL,
      fingerprint TEXT NOT NULL,
      lists TEXT NOT NULL
    )`);
  const readAt = new Date().toISOString();
  const fresh = withoutPhotoUrls(live);
  for (let attempt = 0;attempt < MAX_COMMIT_ATTEMPTS; attempt += 1) {
    const row = await readRow(db, selection);
    if (row !== null && row.startedMs > startedMs)
      return row.lists;
    const merged = mergeSavedProductListsCache(row?.lists, fresh);
    const fingerprint = await fingerprintOf(merged);
    const body = JSON.stringify(merged);
    const committed = row === null ? await db.all(sql`INSERT INTO hatch_saved_products (selection, revision, started_ms, read_at, fingerprint, lists)
              VALUES (${selection.key}, 1, ${startedMs}, ${readAt}, ${fingerprint}, ${body})
              ON CONFLICT(selection) DO NOTHING RETURNING revision`) : await db.all(sql`UPDATE hatch_saved_products
              SET revision = revision + 1, started_ms = ${startedMs}, read_at = ${readAt},
                fingerprint = ${fingerprint}, lists = ${body}
              WHERE selection = ${selection.key} AND revision = ${row.revision} RETURNING revision`);
    if (committed.length === 0)
      continue;
    if (row?.fingerprint !== fingerprint)
      ctx.invalidateQueries();
    return merged;
  }
  throw new Error("the saved products cache kept changing during this read; try again");
}
async function cacheTableExists(db) {
  const rows = await db.all(sql`SELECT name FROM sqlite_master WHERE type = 'table' AND name = ${CACHE_TABLE}`);
  return rows.length > 0;
}
var STORED_ITEM = object({
  product: PRODUCT_SCHEMA,
  image: _null3(),
  imageKey: string2().regex(IMAGE_KEY).nullable(),
  imageVersion: string2().min(1).nullable(),
  savedAt: string2().nullable(),
  price: _enum(["current", "saved", "refreshing", "cached"])
});
var STORED_LISTS = object({
  lists: array(object({ list: string2(), missing: boolean2(), items: array(STORED_ITEM) }))
});
var STORED_ROW = object({
  revision: number2().int(),
  started_ms: number2().int(),
  read_at: string2(),
  fingerprint: string2(),
  lists: string2()
});
async function readRow(db, selection) {
  const rows = await db.all(sql`SELECT revision, started_ms, read_at, fingerprint, lists FROM hatch_saved_products
      WHERE selection = ${selection.key}`);
  if (rows.length === 0)
    return null;
  const row = STORED_ROW.safeParse(rows[0]);
  let lists;
  try {
    lists = row.success ? JSON.parse(row.data.lists) : undefined;
  } catch {
    lists = undefined;
  }
  const parsed = STORED_LISTS.safeParse(lists);
  if (!row.success || !parsed.success) {
    throw new Error("the saved products cache in this Space's database is unreadable");
  }
  return {
    revision: row.data.revision,
    startedMs: row.data.started_ms,
    readAt: row.data.read_at,
    fingerprint: row.data.fingerprint,
    lists: parsed.data
  };
}
function withoutPhotoUrls(lists) {
  return {
    lists: lists.lists.map((list) => ({
      ...list,
      items: list.items.map((item) => ({ ...item, image: null }))
    }))
  };
}
async function fingerprintOf(lists) {
  const shown = lists.lists.map((list) => ({
    list: list.list,
    missing: list.missing,
    items: list.items.map((item) => {
      const { image_url: _expiring, ...product } = item.product;
      return {
        product,
        imageKey: item.imageKey,
        imageVersion: item.imageVersion,
        savedAt: item.savedAt,
        price: item.price === "current" || item.price === "cached" ? "checked" : "saved"
      };
    })
  }));
  const bytes = new TextEncoder().encode(canonicalJson(shown));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
function canonicalJson(value) {
  if (Array.isArray(value))
    return `[${value.map(canonicalJson).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value).filter(([, field]) => field !== undefined).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
    return `{${entries.map(([key, field]) => `${JSON.stringify(key)}:${canonicalJson(field)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}
async function publicLists(ctx, lists, { live, messages }) {
  const photos = new Map;
  const photo = (item) => {
    const { imageKey: key, imageVersion: version } = item;
    if (key === null || version === null)
      return Promise.resolve(null);
    const cacheKey = `${key}
${version}`;
    let url = photos.get(cacheKey);
    if (url === undefined) {
      url = live ? versionedUrl(ctx, key, version) : storedPhotoUrl(ctx, key);
      photos.set(cacheKey, url);
    }
    return url;
  };
  return Promise.all(lists.lists.map(async (list) => ({
    list: list.list,
    missing: list.missing,
    items: await Promise.all(list.items.map(async (item) => ({
      product: item.product,
      image: await photo(item),
      priceLabel: priceLabel(item, live, messages)
    })))
  })));
}
async function storedPhotoUrl(ctx, key) {
  const stored = await ctx.blobs.head(key);
  if (stored === null || stored.key !== key || !IMAGE_CONTENT_TYPES.has(stored.contentType) || stored.size <= 0 || stored.etag.length === 0) {
    return null;
  }
  return versionedUrl(ctx, key, stored.etag);
}
async function versionedUrl(ctx, key, version) {
  const url = await ctx.blobs.getUrl(key);
  const hash = url.indexOf("#");
  const [base, fragment] = hash === -1 ? [url, ""] : [url.slice(0, hash), url.slice(hash)];
  return `${base}${base.includes("?") ? "&" : "?"}v=${encodeURIComponent(version)}${fragment}`;
}
function priceLabel(item, live, messages) {
  const { price, sale_price: sale } = item.product;
  if (!price && !sale)
    return null;
  switch (item.price) {
    case "current":
      return live ? messages.currentPrice : messages.lastCheckedPrice;
    case "cached":
      return messages.lastCheckedPrice;
    case "saved":
    case "refreshing":
      return messages.savedPrice;
  }
}

// ../node_modules/@hatch/space-sdk/dist/index.js
var defineAction = createDefineAction();
var savedProductsAction = savedProductsActionFor();

// ../node_modules/drizzle-orm/sqlite-core/foreign-keys.js
class ForeignKeyBuilder {
  static [entityKind] = "SQLiteForeignKeyBuilder";
  reference;
  _onUpdate;
  _onDelete;
  constructor(config, actions) {
    this.reference = () => {
      const { name, columns, foreignColumns } = config();
      return { name, columns, foreignTable: foreignColumns[0].table, foreignColumns };
    };
    if (actions) {
      this._onUpdate = actions.onUpdate;
      this._onDelete = actions.onDelete;
    }
  }
  onUpdate(action) {
    this._onUpdate = action;
    return this;
  }
  onDelete(action) {
    this._onDelete = action;
    return this;
  }
  build(table) {
    return new ForeignKey(table, this);
  }
}

class ForeignKey {
  constructor(table, builder) {
    this.table = table;
    this.reference = builder.reference;
    this.onUpdate = builder._onUpdate;
    this.onDelete = builder._onDelete;
  }
  static [entityKind] = "SQLiteForeignKey";
  reference;
  onUpdate;
  onDelete;
  getName() {
    const { name, columns, foreignColumns } = this.reference();
    const columnNames = columns.map((column) => column.name);
    const foreignColumnNames = foreignColumns.map((column) => column.name);
    const chunks = [
      this.table[TableName],
      ...columnNames,
      foreignColumns[0].table[TableName],
      ...foreignColumnNames
    ];
    return name ?? `${chunks.join("_")}_fk`;
  }
}

// ../node_modules/drizzle-orm/sqlite-core/unique-constraint.js
function uniqueKeyName(table, columns) {
  return `${table[TableName]}_${columns.join("_")}_unique`;
}

// ../node_modules/drizzle-orm/sqlite-core/columns/common.js
class SQLiteColumnBuilder extends ColumnBuilder {
  static [entityKind] = "SQLiteColumnBuilder";
  foreignKeyConfigs = [];
  references(ref, actions = {}) {
    this.foreignKeyConfigs.push({ ref, actions });
    return this;
  }
  unique(name) {
    this.config.isUnique = true;
    this.config.uniqueName = name;
    return this;
  }
  generatedAlwaysAs(as, config) {
    this.config.generated = {
      as,
      type: "always",
      mode: config?.mode ?? "virtual"
    };
    return this;
  }
  buildForeignKeys(column, table) {
    return this.foreignKeyConfigs.map(({ ref, actions }) => {
      return ((ref2, actions2) => {
        const builder = new ForeignKeyBuilder(() => {
          const foreignColumn = ref2();
          return { columns: [column], foreignColumns: [foreignColumn] };
        });
        if (actions2.onUpdate) {
          builder.onUpdate(actions2.onUpdate);
        }
        if (actions2.onDelete) {
          builder.onDelete(actions2.onDelete);
        }
        return builder.build(table);
      })(ref, actions);
    });
  }
}

class SQLiteColumn extends Column {
  constructor(table, config) {
    if (!config.uniqueName) {
      config.uniqueName = uniqueKeyName(table, [config.name]);
    }
    super(table, config);
    this.table = table;
  }
  static [entityKind] = "SQLiteColumn";
}

// ../node_modules/drizzle-orm/sqlite-core/columns/blob.js
class SQLiteBigIntBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteBigIntBuilder";
  constructor(name) {
    super(name, "bigint", "SQLiteBigInt");
  }
  build(table) {
    return new SQLiteBigInt(table, this.config);
  }
}

class SQLiteBigInt extends SQLiteColumn {
  static [entityKind] = "SQLiteBigInt";
  getSQLType() {
    return "blob";
  }
  mapFromDriverValue(value) {
    if (typeof Buffer !== "undefined" && Buffer.from) {
      const buf = Buffer.isBuffer(value) ? value : value instanceof ArrayBuffer ? Buffer.from(value) : value.buffer ? Buffer.from(value.buffer, value.byteOffset, value.byteLength) : Buffer.from(value);
      return BigInt(buf.toString("utf8"));
    }
    return BigInt(textDecoder.decode(value));
  }
  mapToDriverValue(value) {
    return Buffer.from(value.toString());
  }
}

class SQLiteBlobJsonBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteBlobJsonBuilder";
  constructor(name) {
    super(name, "json", "SQLiteBlobJson");
  }
  build(table) {
    return new SQLiteBlobJson(table, this.config);
  }
}

class SQLiteBlobJson extends SQLiteColumn {
  static [entityKind] = "SQLiteBlobJson";
  getSQLType() {
    return "blob";
  }
  mapFromDriverValue(value) {
    if (typeof Buffer !== "undefined" && Buffer.from) {
      const buf = Buffer.isBuffer(value) ? value : value instanceof ArrayBuffer ? Buffer.from(value) : value.buffer ? Buffer.from(value.buffer, value.byteOffset, value.byteLength) : Buffer.from(value);
      return JSON.parse(buf.toString("utf8"));
    }
    return JSON.parse(textDecoder.decode(value));
  }
  mapToDriverValue(value) {
    return Buffer.from(JSON.stringify(value));
  }
}

class SQLiteBlobBufferBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteBlobBufferBuilder";
  constructor(name) {
    super(name, "buffer", "SQLiteBlobBuffer");
  }
  build(table) {
    return new SQLiteBlobBuffer(table, this.config);
  }
}

class SQLiteBlobBuffer extends SQLiteColumn {
  static [entityKind] = "SQLiteBlobBuffer";
  mapFromDriverValue(value) {
    if (Buffer.isBuffer(value)) {
      return value;
    }
    return Buffer.from(value);
  }
  getSQLType() {
    return "blob";
  }
}
function blob(a, b) {
  const { name, config } = getColumnNameAndConfig(a, b);
  if (config?.mode === "json") {
    return new SQLiteBlobJsonBuilder(name);
  }
  if (config?.mode === "bigint") {
    return new SQLiteBigIntBuilder(name);
  }
  return new SQLiteBlobBufferBuilder(name);
}

// ../node_modules/drizzle-orm/sqlite-core/columns/custom.js
class SQLiteCustomColumnBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteCustomColumnBuilder";
  constructor(name, fieldConfig, customTypeParams) {
    super(name, "custom", "SQLiteCustomColumn");
    this.config.fieldConfig = fieldConfig;
    this.config.customTypeParams = customTypeParams;
  }
  build(table) {
    return new SQLiteCustomColumn(table, this.config);
  }
}

class SQLiteCustomColumn extends SQLiteColumn {
  static [entityKind] = "SQLiteCustomColumn";
  sqlName;
  mapTo;
  mapFrom;
  constructor(table, config) {
    super(table, config);
    this.sqlName = config.customTypeParams.dataType(config.fieldConfig);
    this.mapTo = config.customTypeParams.toDriver;
    this.mapFrom = config.customTypeParams.fromDriver;
  }
  getSQLType() {
    return this.sqlName;
  }
  mapFromDriverValue(value) {
    return typeof this.mapFrom === "function" ? this.mapFrom(value) : value;
  }
  mapToDriverValue(value) {
    return typeof this.mapTo === "function" ? this.mapTo(value) : value;
  }
}
function customType(customTypeParams) {
  return (a, b) => {
    const { name, config } = getColumnNameAndConfig(a, b);
    return new SQLiteCustomColumnBuilder(name, config, customTypeParams);
  };
}

// ../node_modules/drizzle-orm/sqlite-core/columns/integer.js
class SQLiteBaseIntegerBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteBaseIntegerBuilder";
  constructor(name, dataType, columnType) {
    super(name, dataType, columnType);
    this.config.autoIncrement = false;
  }
  primaryKey(config) {
    if (config?.autoIncrement) {
      this.config.autoIncrement = true;
    }
    this.config.hasDefault = true;
    return super.primaryKey();
  }
}

class SQLiteBaseInteger extends SQLiteColumn {
  static [entityKind] = "SQLiteBaseInteger";
  autoIncrement = this.config.autoIncrement;
  getSQLType() {
    return "integer";
  }
}

class SQLiteIntegerBuilder extends SQLiteBaseIntegerBuilder {
  static [entityKind] = "SQLiteIntegerBuilder";
  constructor(name) {
    super(name, "number", "SQLiteInteger");
  }
  build(table) {
    return new SQLiteInteger(table, this.config);
  }
}

class SQLiteInteger extends SQLiteBaseInteger {
  static [entityKind] = "SQLiteInteger";
}

class SQLiteTimestampBuilder extends SQLiteBaseIntegerBuilder {
  static [entityKind] = "SQLiteTimestampBuilder";
  constructor(name, mode) {
    super(name, "date", "SQLiteTimestamp");
    this.config.mode = mode;
  }
  defaultNow() {
    return this.default(sql`(cast((julianday('now') - 2440587.5)*86400000 as integer))`);
  }
  build(table) {
    return new SQLiteTimestamp(table, this.config);
  }
}

class SQLiteTimestamp extends SQLiteBaseInteger {
  static [entityKind] = "SQLiteTimestamp";
  mode = this.config.mode;
  mapFromDriverValue(value) {
    if (this.config.mode === "timestamp") {
      return new Date(value * 1000);
    }
    return new Date(value);
  }
  mapToDriverValue(value) {
    const unix = value.getTime();
    if (this.config.mode === "timestamp") {
      return Math.floor(unix / 1000);
    }
    return unix;
  }
}

class SQLiteBooleanBuilder extends SQLiteBaseIntegerBuilder {
  static [entityKind] = "SQLiteBooleanBuilder";
  constructor(name, mode) {
    super(name, "boolean", "SQLiteBoolean");
    this.config.mode = mode;
  }
  build(table) {
    return new SQLiteBoolean(table, this.config);
  }
}

class SQLiteBoolean extends SQLiteBaseInteger {
  static [entityKind] = "SQLiteBoolean";
  mode = this.config.mode;
  mapFromDriverValue(value) {
    return Number(value) === 1;
  }
  mapToDriverValue(value) {
    return value ? 1 : 0;
  }
}
function integer2(a, b) {
  const { name, config } = getColumnNameAndConfig(a, b);
  if (config?.mode === "timestamp" || config?.mode === "timestamp_ms") {
    return new SQLiteTimestampBuilder(name, config.mode);
  }
  if (config?.mode === "boolean") {
    return new SQLiteBooleanBuilder(name, config.mode);
  }
  return new SQLiteIntegerBuilder(name);
}

// ../node_modules/drizzle-orm/sqlite-core/columns/numeric.js
class SQLiteNumericBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteNumericBuilder";
  constructor(name) {
    super(name, "string", "SQLiteNumeric");
  }
  build(table) {
    return new SQLiteNumeric(table, this.config);
  }
}

class SQLiteNumeric extends SQLiteColumn {
  static [entityKind] = "SQLiteNumeric";
  mapFromDriverValue(value) {
    if (typeof value === "string")
      return value;
    return String(value);
  }
  getSQLType() {
    return "numeric";
  }
}

class SQLiteNumericNumberBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteNumericNumberBuilder";
  constructor(name) {
    super(name, "number", "SQLiteNumericNumber");
  }
  build(table) {
    return new SQLiteNumericNumber(table, this.config);
  }
}

class SQLiteNumericNumber extends SQLiteColumn {
  static [entityKind] = "SQLiteNumericNumber";
  mapFromDriverValue(value) {
    if (typeof value === "number")
      return value;
    return Number(value);
  }
  mapToDriverValue = String;
  getSQLType() {
    return "numeric";
  }
}

class SQLiteNumericBigIntBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteNumericBigIntBuilder";
  constructor(name) {
    super(name, "bigint", "SQLiteNumericBigInt");
  }
  build(table) {
    return new SQLiteNumericBigInt(table, this.config);
  }
}

class SQLiteNumericBigInt extends SQLiteColumn {
  static [entityKind] = "SQLiteNumericBigInt";
  mapFromDriverValue = BigInt;
  mapToDriverValue = String;
  getSQLType() {
    return "numeric";
  }
}
function numeric(a, b) {
  const { name, config } = getColumnNameAndConfig(a, b);
  const mode = config?.mode;
  return mode === "number" ? new SQLiteNumericNumberBuilder(name) : mode === "bigint" ? new SQLiteNumericBigIntBuilder(name) : new SQLiteNumericBuilder(name);
}

// ../node_modules/drizzle-orm/sqlite-core/columns/real.js
class SQLiteRealBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteRealBuilder";
  constructor(name) {
    super(name, "number", "SQLiteReal");
  }
  build(table) {
    return new SQLiteReal(table, this.config);
  }
}

class SQLiteReal extends SQLiteColumn {
  static [entityKind] = "SQLiteReal";
  getSQLType() {
    return "real";
  }
}
function real(name) {
  return new SQLiteRealBuilder(name ?? "");
}

// ../node_modules/drizzle-orm/sqlite-core/columns/text.js
class SQLiteTextBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteTextBuilder";
  constructor(name, config) {
    super(name, "string", "SQLiteText");
    this.config.enumValues = config.enum;
    this.config.length = config.length;
  }
  build(table) {
    return new SQLiteText(table, this.config);
  }
}

class SQLiteText extends SQLiteColumn {
  static [entityKind] = "SQLiteText";
  enumValues = this.config.enumValues;
  length = this.config.length;
  constructor(table, config) {
    super(table, config);
  }
  getSQLType() {
    return `text${this.config.length ? `(${this.config.length})` : ""}`;
  }
}

class SQLiteTextJsonBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteTextJsonBuilder";
  constructor(name) {
    super(name, "json", "SQLiteTextJson");
  }
  build(table) {
    return new SQLiteTextJson(table, this.config);
  }
}

class SQLiteTextJson extends SQLiteColumn {
  static [entityKind] = "SQLiteTextJson";
  getSQLType() {
    return "text";
  }
  mapFromDriverValue(value) {
    return JSON.parse(value);
  }
  mapToDriverValue(value) {
    return JSON.stringify(value);
  }
}
function text(a, b = {}) {
  const { name, config } = getColumnNameAndConfig(a, b);
  if (config.mode === "json") {
    return new SQLiteTextJsonBuilder(name);
  }
  return new SQLiteTextBuilder(name, config);
}

// ../node_modules/drizzle-orm/sqlite-core/columns/all.js
function getSQLiteColumnBuilders() {
  return {
    blob,
    customType,
    integer: integer2,
    numeric,
    real,
    text
  };
}

// ../node_modules/drizzle-orm/sqlite-core/table.js
var InlineForeignKeys = Symbol.for("drizzle:SQLiteInlineForeignKeys");

class SQLiteTable extends Table {
  static [entityKind] = "SQLiteTable";
  static Symbol = Object.assign({}, Table.Symbol, {
    InlineForeignKeys
  });
  [Table.Symbol.Columns];
  [InlineForeignKeys] = [];
  [Table.Symbol.ExtraConfigBuilder] = undefined;
}
function sqliteTableBase(name, columns, extraConfig, schema, baseName = name) {
  const rawTable = new SQLiteTable(name, schema, baseName);
  const parsedColumns = typeof columns === "function" ? columns(getSQLiteColumnBuilders()) : columns;
  const builtColumns = Object.fromEntries(Object.entries(parsedColumns).map(([name2, colBuilderBase]) => {
    const colBuilder = colBuilderBase;
    colBuilder.setName(name2);
    const column = colBuilder.build(rawTable);
    rawTable[InlineForeignKeys].push(...colBuilder.buildForeignKeys(column, rawTable));
    return [name2, column];
  }));
  const table = Object.assign(rawTable, builtColumns);
  table[Table.Symbol.Columns] = builtColumns;
  table[Table.Symbol.ExtraConfigColumns] = builtColumns;
  if (extraConfig) {
    table[SQLiteTable.Symbol.ExtraConfigBuilder] = extraConfig;
  }
  return table;
}
var sqliteTable = (name, columns, extraConfig) => {
  return sqliteTableBase(name, columns, extraConfig);
};

// ../node_modules/drizzle-orm/sqlite-core/indexes.js
class IndexBuilderOn {
  constructor(name, unique) {
    this.name = name;
    this.unique = unique;
  }
  static [entityKind] = "SQLiteIndexBuilderOn";
  on(...columns) {
    return new IndexBuilder(this.name, columns, this.unique);
  }
}

class IndexBuilder {
  static [entityKind] = "SQLiteIndexBuilder";
  config;
  constructor(name, columns, unique) {
    this.config = {
      name,
      columns,
      unique,
      where: undefined
    };
  }
  where(condition) {
    this.config.where = condition;
    return this;
  }
  build(table) {
    return new Index(this.config, table);
  }
}

class Index {
  static [entityKind] = "SQLiteIndex";
  config;
  constructor(config, table) {
    this.config = { ...config, table };
  }
}
function uniqueIndex(name) {
  return new IndexBuilderOn(name, true);
}

// src/schema.ts
var users = sqliteTable("users", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  accountId: text("account_id").unique(),
  supabaseId: text("supabase_id").unique(),
  name: text("name").notNull(),
  identifier: text("identifier").notNull().unique(),
  identifierType: text("identifier_type", { enum: ["email", "phone"] }).notNull(),
  passwordHash: text("password_hash").notNull(),
  passwordSalt: text("password_salt").notNull(),
  role: text("role", { enum: ["student", "parent", "teacher", "admin"] }).notNull(),
  bannedAt: integer2("banned_at", { mode: "timestamp_ms" }),
  banReason: text("ban_reason"),
  avatarPreset: text("avatar_preset"),
  avatarBlobKey: text("avatar_blob_key"),
  profileStyle: text("profile_style"),
  companionHat: text("companion_hat"),
  companionOutfit: text("companion_outfit"),
  companionAccessory: text("companion_accessory"),
  robotOutfit: text("robot_outfit"),
  robotColor: text("robot_color"),
  robotAnim: text("robot_anim"),
  robotHat: text("robot_hat"),
  robotAccessory: text("robot_accessory"),
  robotEffect: text("robot_effect"),
  levelOverride: integer2("level_override"),
  rankOverride: text("rank_override", { enum: ["bronze", "silver", "gold", "diamond", "super", "legendary", "global"] }),
  stage: text("stage"),
  grade: text("grade"),
  linkCode: text("link_code").notNull().unique(),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var sessions = sqliteTable("sessions", {
  token: text("token").primaryKey(),
  userId: integer2("user_id").notNull(),
  expiresAt: integer2("expires_at", { mode: "timestamp_ms" }).notNull(),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var accountLinks = sqliteTable("account_links", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  guardianId: integer2("guardian_id").notNull(),
  studentId: integer2("student_id").notNull(),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var passwordResets = sqliteTable("password_resets", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  userId: integer2("user_id").notNull(),
  codeHash: text("code_hash").notNull(),
  expiresAt: integer2("expires_at", { mode: "timestamp_ms" }).notNull(),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var loginCodes = sqliteTable("login_codes", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  userId: integer2("user_id").notNull(),
  codeHash: text("code_hash").notNull(),
  expiresAt: integer2("expires_at", { mode: "timestamp_ms" }).notNull(),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var attempts = sqliteTable("attempts", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  userId: integer2("user_id"),
  bankId: text("bank_id").notNull(),
  stage: text("stage").notNull(),
  grade: text("grade").notNull(),
  subject: text("subject").notNull(),
  topic: text("topic"),
  mode: text("mode", { enum: ["exam", "practice"] }).notNull(),
  total: integer2("total").notNull(),
  correct: integer2("correct").notNull(),
  scorePct: real("score_pct").notNull(),
  durationSec: integer2("duration_sec").notNull(),
  timeLimitSec: integer2("time_limit_sec"),
  detail: text("detail").notNull(),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var gameResults = sqliteTable("game_results", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  userId: integer2("user_id"),
  gameType: text("game_type", { enum: ["speed", "truefalse", "order", "match", "classify", "memory", "chess", "connect4", "tictactoe", "checkers", "othello", "gomoku", "mancala", "dots", "breakthrough", "ultimate", "quoridor", "snakes", "duel", "wordrace", "focus", "community", "admin", "quest", "rewardbox", "tournament", "friend", "sudoku", "g2048", "minesweeper", "season", "contest", "teambattle", "mental", "dictation", "blocks", "studyroom", "speedread", "wordbuild", "chesspuzzle", "multirace", "cyber", "rhetoric", "projectile", "magnet", "bridge", "photosynthesis", "fractions", "starmap", "poetry", "volcano", "soundwaves", "energycity", "celljourney", "weathersim", "calligraphy", "primes", "genetics", "fossils", "oceandepths", "pendulum", "greenhouse", "mapscoords", "population", "friction", "egypttrain", "tides", "hamza", "airpressure", "traffic", "rockcycle", "immune", "probability", "logicgates", "earthlayers", "forensic", "hieroglyphs", "internet", "naturalselection", "osmosis", "beecolony", "cryptography", "desalination", "soil", "voting", "budget", "homedesign", "stockmarket", "podcast", "restaurant", "perfume", "shortfilm", "football", "musicstudio", "gamemaker", "emergency", "photography", "fashion", "reserve", "mars", "pyramid", "island", "epidemic", "dubbing", "racecar", "fantasyworld", "cairometro", "restoration", "atc", "robotrace", "redsea", "amusement", "antarctic", "animationstudio", "suez", "dam", "weatherballoon", "glassblowing", "fishfarm", "hotairballoon", "languages"] }).notNull(),
  ref: text("ref"),
  bankId: text("bank_id").notNull(),
  stage: text("stage").notNull(),
  grade: text("grade").notNull(),
  subject: text("subject").notNull(),
  points: integer2("points").notNull(),
  correct: integer2("correct").notNull(),
  total: integer2("total").notNull(),
  durationSec: integer2("duration_sec").notNull(),
  localDate: text("local_date").notNull(),
  dailyBonus: integer2("daily_bonus").notNull().default(0),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var usageMinutes = sqliteTable("usage_minutes", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  userId: integer2("user_id"),
  localDate: text("local_date").notNull(),
  minutes: integer2("minutes").notNull().default(0),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  updatedAt: integer2("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var duels = sqliteTable("duels", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(),
  bankId: text("bank_id").notNull(),
  stage: text("stage").notNull(),
  grade: text("grade").notNull(),
  subject: text("subject").notNull(),
  seed: integer2("seed").notNull(),
  hostUserId: integer2("host_user_id").notNull(),
  guestUserId: integer2("guest_user_id"),
  status: text("status", { enum: ["waiting", "active", "finished", "cancelled"] }).notNull().default("waiting"),
  hostScore: integer2("host_score").notNull().default(0),
  guestScore: integer2("guest_score").notNull().default(0),
  hostCorrect: integer2("host_correct").notNull().default(0),
  guestCorrect: integer2("guest_correct").notNull().default(0),
  hostAnswered: integer2("host_answered").notNull().default(0),
  guestAnswered: integer2("guest_answered").notNull().default(0),
  winnerUserId: integer2("winner_user_id"),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  startedAt: integer2("started_at", { mode: "timestamp_ms" }),
  finishedAt: integer2("finished_at", { mode: "timestamp_ms" })
});
var duelAnswers = sqliteTable("duel_answers", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  duelId: integer2("duel_id").notNull(),
  userId: integer2("user_id").notNull(),
  qIndex: integer2("q_index").notNull(),
  chosen: integer2("chosen").notNull(),
  correct: integer2("correct").notNull(),
  points: integer2("points").notNull(),
  elapsedMs: integer2("elapsed_ms").notNull(),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var wordRaces = sqliteTable("word_races", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(),
  seed: integer2("seed").notNull(),
  visibility: text("visibility", { enum: ["code", "public"] }).notNull().default("code"),
  hostUserId: integer2("host_user_id").notNull(),
  guestUserId: integer2("guest_user_id"),
  status: text("status", { enum: ["waiting", "active", "finished", "cancelled"] }).notNull().default("waiting"),
  hostScore: integer2("host_score").notNull().default(0),
  guestScore: integer2("guest_score").notNull().default(0),
  hostCorrect: integer2("host_correct").notNull().default(0),
  guestCorrect: integer2("guest_correct").notNull().default(0),
  hostAnswered: integer2("host_answered").notNull().default(0),
  guestAnswered: integer2("guest_answered").notNull().default(0),
  winnerUserId: integer2("winner_user_id"),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  startedAt: integer2("started_at", { mode: "timestamp_ms" }),
  finishedAt: integer2("finished_at", { mode: "timestamp_ms" })
});
var wordRaceAnswers = sqliteTable("word_race_answers", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  raceId: integer2("race_id").notNull(),
  userId: integer2("user_id").notNull(),
  qIndex: integer2("q_index").notNull(),
  chosen: integer2("chosen").notNull(),
  correct: integer2("correct").notNull(),
  points: integer2("points").notNull(),
  elapsedMs: integer2("elapsed_ms").notNull(),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var certificates = sqliteTable("certificates", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  userId: integer2("user_id").notNull(),
  kind: text("kind").notNull(),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var boardMatches = sqliteTable("board_matches", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(),
  game: text("game", { enum: ["chess", "connect4", "tictactoe", "checkers", "othello", "gomoku", "mancala", "dots", "breakthrough", "ultimate", "quoridor", "snakes"] }).notNull(),
  visibility: text("visibility", { enum: ["code", "public"] }).notNull().default("code"),
  hostUserId: integer2("host_user_id").notNull(),
  guestUserId: integer2("guest_user_id"),
  status: text("status", { enum: ["waiting", "active", "finished", "cancelled"] }).notNull().default("waiting"),
  moves: text("moves").notNull().default("[]"),
  winnerUserId: integer2("winner_user_id"),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  startedAt: integer2("started_at", { mode: "timestamp_ms" }),
  updatedAt: integer2("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  finishedAt: integer2("finished_at", { mode: "timestamp_ms" })
});
var flashcardMarks = sqliteTable("flashcard_marks", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  userId: integer2("user_id").notNull(),
  bankId: text("bank_id").notNull(),
  qIndex: integer2("q_index").notNull(),
  known: integer2("known").notNull().default(0),
  updatedAt: integer2("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var storePurchases = sqliteTable("store_purchases", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  userId: integer2("user_id").notNull(),
  itemId: text("item_id").notNull(),
  cost: integer2("cost").notNull(),
  localDate: text("local_date"),
  used: integer2("used").notNull().default(0),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var placementResults = sqliteTable("placement_results", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  userId: integer2("user_id").notNull(),
  bankId: text("bank_id").notNull(),
  stage: text("stage").notNull(),
  grade: text("grade").notNull(),
  subject: text("subject").notNull(),
  total: integer2("total").notNull(),
  correct: integer2("correct").notNull(),
  scorePct: real("score_pct").notNull(),
  level: text("level").notNull(),
  weakTopics: text("weak_topics").notNull().default("[]"),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var communityQuestions = sqliteTable("community_questions", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  userId: integer2("user_id").notNull(),
  bankId: text("bank_id").notNull(),
  stage: text("stage").notNull(),
  grade: text("grade").notNull(),
  subject: text("subject").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var communityAnswers = sqliteTable("community_answers", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  questionId: integer2("question_id").notNull(),
  userId: integer2("user_id").notNull(),
  body: text("body").notNull(),
  isBest: integer2("is_best").notNull().default(0),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull()
});
var friendships = sqliteTable("friendships", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  userId: integer2("user_id").notNull(),
  friendId: integer2("friend_id").notNull(),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var friendRequests = sqliteTable("friend_requests", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  fromUserId: integer2("from_user_id").notNull(),
  toUserId: integer2("to_user_id").notNull(),
  status: text("status", { enum: ["pending", "accepted", "declined", "cancelled"] }).notNull().default("pending"),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var gameChallenges = sqliteTable("game_challenges", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  fromUserId: integer2("from_user_id").notNull(),
  toUserId: integer2("to_user_id").notNull(),
  kind: text("kind", { enum: ["duel", "board", "wordrace"] }).notNull(),
  refId: integer2("ref_id").notNull(),
  status: text("status", { enum: ["pending", "accepted", "declined", "cancelled"] }).notNull().default("pending"),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var dailyRewards = sqliteTable("daily_rewards", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  userId: integer2("user_id").notNull(),
  localDate: text("local_date").notNull(),
  streak: integer2("streak").notNull(),
  points: integer2("points").notNull(),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
}, (t) => [
  uniqueIndex("daily_rewards_user_day_unique").on(t.userId, t.localDate)
]);
var teams = sqliteTable("teams", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  code: text("code").notNull().unique(),
  ownerUserId: integer2("owner_user_id").notNull(),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var teamMembers = sqliteTable("team_members", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  teamId: integer2("team_id").notNull(),
  userId: integer2("user_id").notNull().unique(),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var tournamentEntries = sqliteTable("tournament_entries", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  weekStart: text("week_start").notNull(),
  userId: integer2("user_id").notNull(),
  wins: integer2("wins").notNull().default(0),
  eliminated: integer2("eliminated").notNull().default(0),
  champion: integer2("champion").notNull().default(0),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var tournamentMatches = sqliteTable("tournament_matches", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  weekStart: text("week_start").notNull(),
  round: integer2("round").notNull(),
  bankId: text("bank_id").notNull(),
  seed: integer2("seed").notNull(),
  aUserId: integer2("a_user_id").notNull(),
  bUserId: integer2("b_user_id").notNull(),
  aScore: integer2("a_score").notNull().default(0),
  bScore: integer2("b_score").notNull().default(0),
  aCorrect: integer2("a_correct").notNull().default(0),
  bCorrect: integer2("b_correct").notNull().default(0),
  aAnswered: integer2("a_answered").notNull().default(0),
  bAnswered: integer2("b_answered").notNull().default(0),
  winnerUserId: integer2("winner_user_id"),
  status: text("status", { enum: ["active", "finished"] }).notNull().default("active"),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  finishedAt: integer2("finished_at", { mode: "timestamp_ms" })
});
var notifications = sqliteTable("notifications", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  userId: integer2("user_id").notNull(),
  kind: text("kind", { enum: ["challenge", "tournament", "reward", "quest", "friend", "team", "season", "certificate", "announcement"] }).notNull(),
  ref: text("ref").notNull(),
  meta: text("meta").notNull().default("{}"),
  readAt: integer2("read_at", { mode: "timestamp_ms" }),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var contests = sqliteTable("contests", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(),
  bankId: text("bank_id").notNull(),
  stage: text("stage").notNull(),
  grade: text("grade").notNull(),
  subject: text("subject").notNull(),
  seed: integer2("seed").notNull(),
  hostUserId: integer2("host_user_id").notNull(),
  status: text("status", { enum: ["waiting", "active", "finished", "cancelled"] }).notNull().default("waiting"),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  startedAt: integer2("started_at", { mode: "timestamp_ms" }),
  finishedAt: integer2("finished_at", { mode: "timestamp_ms" })
});
var contestPlayers = sqliteTable("contest_players", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  contestId: integer2("contest_id").notNull(),
  userId: integer2("user_id").notNull(),
  score: integer2("score").notNull().default(0),
  correct: integer2("correct").notNull().default(0),
  answered: integer2("answered").notNull().default(0),
  totalElapsedMs: integer2("total_elapsed_ms").notNull().default(0),
  awardedPoints: integer2("awarded_points"),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var contestAnswers = sqliteTable("contest_answers", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  contestId: integer2("contest_id").notNull(),
  userId: integer2("user_id").notNull(),
  qIndex: integer2("q_index").notNull(),
  chosen: integer2("chosen").notNull(),
  correct: integer2("correct").notNull(),
  points: integer2("points").notNull(),
  elapsedMs: integer2("elapsed_ms").notNull(),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var teamBattles = sqliteTable("team_battles", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  teamAId: integer2("team_a_id").notNull(),
  teamBId: integer2("team_b_id"),
  bankId: text("bank_id").notNull(),
  stage: text("stage").notNull(),
  grade: text("grade").notNull(),
  subject: text("subject").notNull(),
  seed: integer2("seed").notNull(),
  createdByUserId: integer2("created_by_user_id").notNull(),
  status: text("status", { enum: ["open", "active", "finished", "cancelled"] }).notNull().default("open"),
  winnerTeamId: integer2("winner_team_id"),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  startedAt: integer2("started_at", { mode: "timestamp_ms" }),
  deadlineAt: integer2("deadline_at", { mode: "timestamp_ms" }),
  finishedAt: integer2("finished_at", { mode: "timestamp_ms" })
});
var teamBattlePlays = sqliteTable("team_battle_plays", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  battleId: integer2("battle_id").notNull(),
  userId: integer2("user_id").notNull(),
  teamId: integer2("team_id").notNull(),
  score: integer2("score").notNull().default(0),
  correct: integer2("correct").notNull().default(0),
  total: integer2("total").notNull().default(0),
  awardedPoints: integer2("awarded_points"),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var curriculumFacts = sqliteTable("curriculum_facts", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  factKey: text("fact_key").unique(),
  factAr: text("fact_ar").notNull(),
  factEn: text("fact_en").notNull(),
  keywords: text("keywords").notNull().default(""),
  updatedAt: integer2("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var tournamentAnswers = sqliteTable("tournament_answers", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  matchId: integer2("match_id").notNull(),
  userId: integer2("user_id").notNull(),
  qIndex: integer2("q_index").notNull(),
  chosen: integer2("chosen").notNull(),
  correct: integer2("correct").notNull(),
  points: integer2("points").notNull(),
  elapsedMs: integer2("elapsed_ms").notNull(),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var assistantAnswers = sqliteTable("assistant_answers", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  userId: integer2("user_id").notNull(),
  text: text("text").notNull(),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var announcements = sqliteTable("announcements", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  kind: text("kind", { enum: ["announcement", "contest"] }).notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  prize: text("prize"),
  targetGrade: text("target_grade"),
  endsAt: integer2("ends_at", { mode: "timestamp_ms" }),
  createdByUserId: integer2("created_by_user_id").notNull(),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var announcementEntries = sqliteTable("announcement_entries", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  announcementId: integer2("announcement_id").notNull(),
  userId: integer2("user_id").notNull(),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var studyRooms = sqliteTable("study_rooms", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(),
  bankId: text("bank_id").notNull(),
  stage: text("stage").notNull(),
  grade: text("grade").notNull(),
  subject: text("subject").notNull(),
  topic: text("topic"),
  seed: integer2("seed").notNull(),
  hostUserId: integer2("host_user_id").notNull(),
  status: text("status", { enum: ["waiting", "active", "finished", "cancelled"] }).notNull().default("waiting"),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  startedAt: integer2("started_at", { mode: "timestamp_ms" }),
  finishedAt: integer2("finished_at", { mode: "timestamp_ms" })
});
var studyRoomMembers = sqliteTable("study_room_members", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  roomId: integer2("room_id").notNull(),
  userId: integer2("user_id").notNull(),
  score: integer2("score").notNull().default(0),
  correct: integer2("correct").notNull().default(0),
  answered: integer2("answered").notNull().default(0),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var studyRoomAnswers = sqliteTable("study_room_answers", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  roomId: integer2("room_id").notNull(),
  userId: integer2("user_id").notNull(),
  qIndex: integer2("q_index").notNull(),
  chosen: integer2("chosen").notNull(),
  correct: integer2("correct").notNull(),
  points: integer2("points").notNull(),
  elapsedMs: integer2("elapsed_ms").notNull(),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var examChallenges = sqliteTable("exam_challenges", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  bankId: text("bank_id").notNull(),
  stage: text("stage").notNull(),
  grade: text("grade").notNull(),
  subject: text("subject").notNull(),
  topic: text("topic"),
  seed: integer2("seed").notNull(),
  challengerUserId: integer2("challenger_user_id").notNull(),
  opponentUserId: integer2("opponent_user_id").notNull(),
  status: text("status", { enum: ["active", "finished", "cancelled", "declined"] }).notNull().default("active"),
  challengerCorrect: integer2("challenger_correct").notNull().default(0),
  challengerAnswered: integer2("challenger_answered").notNull().default(0),
  opponentCorrect: integer2("opponent_correct").notNull().default(0),
  opponentAnswered: integer2("opponent_answered").notNull().default(0),
  winnerUserId: integer2("winner_user_id"),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  finishedAt: integer2("finished_at", { mode: "timestamp_ms" })
});
var examChallengeAnswers = sqliteTable("exam_challenge_answers", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  challengeId: integer2("challenge_id").notNull(),
  userId: integer2("user_id").notNull(),
  qIndex: integer2("q_index").notNull(),
  chosen: integer2("chosen").notNull(),
  correct: integer2("correct").notNull(),
  elapsedMs: integer2("elapsed_ms").notNull(),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var termFavorites = sqliteTable("term_favorites", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  userId: integer2("user_id").notNull(),
  termId: text("term_id").notNull(),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var photoTranslations = sqliteTable("photo_translations", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  userId: integer2("user_id").notNull(),
  originalText: text("original_text").notNull(),
  translation: text("translation").notNull(),
  explanation: text("explanation").notNull(),
  exampleEn: text("example_en").notNull(),
  exampleAr: text("example_ar").notNull(),
  wordsJson: text("words_json").notNull(),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var smartNotes = sqliteTable("smart_notes", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  userId: integer2("user_id").notNull(),
  title: text("title").notNull(),
  sourceKind: text("source_kind", { enum: ["typed", "photo"] }).notNull(),
  sourceText: text("source_text").notNull(),
  summary: text("summary").notNull(),
  keyPointsJson: text("key_points_json").notNull(),
  questionsJson: text("questions_json").notNull(),
  cardsJson: text("cards_json").notNull(),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var lessonDialogues = sqliteTable("lesson_dialogues", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  userId: integer2("user_id").notNull(),
  bankId: text("bank_id").notNull(),
  topic: text("topic").notNull(),
  lang: text("lang", { enum: ["ar", "en"] }).notNull(),
  linesJson: text("lines_json").notNull(),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var cheatEvents = sqliteTable("cheat_events", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  userId: integer2("user_id").notNull(),
  bankId: text("bank_id").notNull(),
  stage: text("stage").notNull(),
  grade: text("grade").notNull(),
  subject: text("subject").notNull(),
  examKind: text("exam_kind", { enum: ["standard", "interactive"] }).notNull(),
  kind: text("kind", { enum: ["tab_switch", "window_blur"] }).notNull(),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});

// .generated/privileged.contract.ts
var PrivilegedContracts = definePrivilegedContracts({
  sampleBank: {
    request: object({
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      count: number2().int().min(1).max(200),
      seed: number2().int().min(0),
      topic: string2().min(1).max(120).optional()
    }),
    response: object({
      total: number2().int(),
      questions: array(object({
        q: string2(),
        options: array(string2()),
        answer: number2().int(),
        why: string2(),
        ref: string2().optional(),
        unit: string2().optional(),
        track: string2().optional()
      }))
    }),
    timeoutMs: 30000
  },
  bankUnits: {
    request: object({
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/)
    }),
    response: object({
      total: number2().int(),
      units: array(object({
        name: string2(),
        count: number2().int()
      }))
    }),
    timeoutMs: 30000
  },
  bankTopics: {
    request: object({
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/)
    }),
    response: object({
      total: number2().int(),
      topics: array(object({
        name: string2(),
        count: number2().int()
      }))
    }),
    timeoutMs: 30000
  },
  searchBanks: {
    request: object({
      bankIds: array(string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/)).min(1).max(16),
      query: string2().min(2).max(200)
    }),
    response: object({
      topics: array(object({
        bankId: string2(),
        name: string2(),
        count: number2().int(),
        score: number2().int()
      })),
      questions: array(object({
        bankId: string2(),
        q: string2(),
        options: array(string2()),
        answer: number2().int(),
        why: string2(),
        topic: string2().nullable()
      }))
    }),
    timeoutMs: 30000
  },
  sampleBankTopics: {
    request: object({
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      count: number2().int().min(1).max(200),
      seed: number2().int().min(0)
    }),
    response: object({
      total: number2().int(),
      questions: array(object({
        q: string2(),
        options: array(string2()),
        answer: number2().int(),
        why: string2(),
        topic: string2().nullable()
      }))
    }),
    timeoutMs: 30000
  },
  flashcardDeck: {
    request: object({
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      count: number2().int().min(1).max(60),
      seed: number2().int().min(0),
      firstIndices: array(number2().int().min(0)).max(60),
      skipIndices: array(number2().int().min(0)).max(2000)
    }),
    response: object({
      total: number2().int(),
      cards: array(object({
        index: number2().int(),
        front: string2(),
        answer: string2(),
        why: string2()
      }))
    }),
    timeoutMs: 30000
  },
  topicScript: {
    request: object({
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      topic: string2().min(1).max(120)
    }),
    response: object({
      script: string2(),
      facts: number2().int(),
      chars: number2().int(),
      segments: array(object({
        q: string2(),
        answer: string2(),
        why: string2(),
        fact: string2()
      }))
    }),
    timeoutMs: 30000
  },
  topicSummary: {
    request: object({
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      topic: string2().min(1).max(120)
    }),
    response: object({
      topicCount: number2().int(),
      keyPoints: array(string2()),
      examples: array(object({
        q: string2(),
        answer: string2(),
        why: string2()
      }))
    }),
    timeoutMs: 30000
  },
  mindMap: {
    request: object({
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      topic: string2().min(1).max(120)
    }),
    response: object({
      topicCount: number2().int(),
      keyPoints: array(string2()),
      examples: array(object({
        q: string2(),
        answer: string2(),
        why: string2()
      }))
    }),
    timeoutMs: 30000
  },
  quranSurah: {
    request: object({
      surah: number2().int().min(1).max(114),
      fromAyah: number2().int().min(1).max(286),
      toAyah: number2().int().min(1).max(286)
    }),
    response: object({
      totalAyahs: number2().int(),
      verses: array(object({
        n: number2().int(),
        text: string2()
      }))
    }),
    timeoutMs: 30000
  },
  synthesizeSpeech: {
    request: object({ text: string2().min(1).max(700), language: _enum(["ar", "en"]).default("ar") }),
    response: object({
      ok: boolean2(),
      audioBase64: string2().nullable(),
      error: string2().nullable()
    }),
    timeoutMs: 120000
  },
  supabaseSendOtp: {
    request: object({ email: string2().email().max(120) }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    timeoutMs: 50000
  },
  supabaseVerifyOtp: {
    request: object({ email: string2().email().max(120), code: string2().regex(/^[0-9]{8}$/) }),
    response: object({
      ok: boolean2(),
      supabaseUserId: string2().nullable(),
      error: string2().nullable()
    }),
    timeoutMs: 50000
  },
  supabaseSignUp: {
    request: object({
      email: string2().email().max(120),
      password: string2().min(6).max(72)
    }),
    response: object({
      ok: boolean2(),
      supabaseUserId: string2().nullable(),
      error: string2().nullable()
    }),
    timeoutMs: 50000
  },
  supabasePasswordSignIn: {
    request: object({
      email: string2().email().max(120),
      password: string2().min(1).max(72)
    }),
    response: object({
      ok: boolean2(),
      supabaseUserId: string2().nullable(),
      error: string2().nullable()
    }),
    timeoutMs: 50000
  },
  supabaseSyncProfile: {
    request: object({
      supabaseUserId: string2().uuid(),
      email: string2().email().max(120),
      fullName: string2().max(60),
      role: _enum(["student", "parent", "teacher", "admin"]),
      stage: string2().max(10).nullable(),
      grade: string2().max(10).nullable()
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    timeoutMs: 20000
  },
  supabaseSyncAttempt: {
    request: object({
      supabaseUserId: string2().uuid(),
      subject: string2().max(30),
      score: number2().int().min(0).max(200),
      total: number2().int().min(1).max(200)
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    timeoutMs: 20000
  },
  supabaseSyncGameResult: {
    request: object({
      supabaseUserId: string2().uuid(),
      game: _enum(["speed", "truefalse", "order", "match", "classify", "memory", "chess", "connect4", "tictactoe", "checkers", "othello", "gomoku", "mancala", "dots", "breakthrough", "ultimate", "quoridor", "snakes", "duel", "wordrace", "focus", "community", "admin", "quest", "rewardbox", "tournament", "friend", "sudoku", "g2048", "minesweeper", "season", "contest", "teambattle", "mental", "dictation", "blocks"]),
      points: number2().int().min(-2000).max(2000)
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    timeoutMs: 20000
  },
  supabaseDeleteAccountData: {
    request: object({
      supabaseUserId: string2().uuid()
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    timeoutMs: 30000
  },
  supabaseStatus: {
    request: object({}),
    response: object({
      authOk: boolean2(),
      tablesOk: boolean2(),
      error: string2().nullable()
    }),
    timeoutMs: 60000
  },
  launchPrepStatus: {
    request: object({}),
    response: object({
      pagesConfigReady: boolean2(),
      rlsScriptReady: boolean2(),
      publishingGuideReady: boolean2(),
      anonKeyOnly: boolean2(),
      gitRepoReady: boolean2(),
      gitBranch: string2().nullable(),
      gitRemote: string2().nullable(),
      gitHasCommit: boolean2()
    }),
    timeoutMs: 20000
  }
});

// src/supabase-config.ts
var SUPABASE_URL = "https://matzvnnvkunngppcvkya.supabase.co";

// src/boardgames.ts
var FILES = "abcdefgh";
function chessSquareName(idx) {
  const row = Math.floor(idx / 8);
  const col = idx % 8;
  return `${FILES[col] ?? "a"}${8 - row}`;
}
function initialChessState() {
  const board = new Array(64).fill("");
  const back = ["r", "n", "b", "q", "k", "b", "n", "r"];
  for (let c = 0;c < 8; c++) {
    board[c] = `b${back[c]}`;
    board[8 + c] = "bp";
    board[48 + c] = "wp";
    board[56 + c] = `w${back[c]}`;
  }
  return { board, turn: "w", castling: "KQkq", ep: -1, half: 0, full: 1 };
}
function kingIndex(state, color) {
  const target = `${color}k`;
  for (let i = 0;i < 64; i++)
    if (state.board[i] === target)
      return i;
  return -1;
}
function chessSquareAttacked(state, idx, by) {
  const row = Math.floor(idx / 8);
  const col = idx % 8;
  const board = state.board;
  const pawnRow = by === "w" ? row + 1 : row - 1;
  if (pawnRow >= 0 && pawnRow < 8) {
    for (const dc of [-1, 1]) {
      const c = col + dc;
      if (c >= 0 && c < 8 && board[pawnRow * 8 + c] === `${by}p`)
        return true;
    }
  }
  for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
    const r = row + dr;
    const c = col + dc;
    if (r >= 0 && r < 8 && c >= 0 && c < 8 && board[r * 8 + c] === `${by}n`)
      return true;
  }
  for (let dr = -1;dr <= 1; dr++) {
    for (let dc = -1;dc <= 1; dc++) {
      if (dr === 0 && dc === 0)
        continue;
      const r = row + dr;
      const c = col + dc;
      if (r >= 0 && r < 8 && c >= 0 && c < 8 && board[r * 8 + c] === `${by}k`)
        return true;
    }
  }
  const ray = (dirs, types) => {
    for (const [dr, dc] of dirs) {
      let r = row + dr;
      let c = col + dc;
      while (r >= 0 && r < 8 && c >= 0 && c < 8) {
        const p = board[r * 8 + c] ?? "";
        if (p !== "") {
          if (p[0] === by && types.includes(p[1] ?? ""))
            return true;
          break;
        }
        r += dr;
        c += dc;
      }
    }
    return false;
  };
  if (ray([[1, 1], [1, -1], [-1, 1], [-1, -1]], "bq"))
    return true;
  if (ray([[1, 0], [-1, 0], [0, 1], [0, -1]], "rq"))
    return true;
  return false;
}
function chessInCheck(state, color) {
  const k = kingIndex(state, color);
  return k >= 0 && chessSquareAttacked(state, k, color === "w" ? "b" : "w");
}
function pseudoMoves(state, color) {
  const moves = [];
  const board = state.board;
  const enemy = color === "w" ? "b" : "w";
  const push = (from, to, extra) => {
    moves.push({
      from,
      to,
      promo: null,
      capture: (board[to] ?? "") !== "",
      epCapture: false,
      doublePush: false,
      castle: null,
      ...extra
    });
  };
  for (let i = 0;i < 64; i++) {
    const piece = board[i] ?? "";
    if (piece === "" || piece[0] !== color)
      continue;
    const type = piece[1];
    const row = Math.floor(i / 8);
    const col = i % 8;
    if (type === "p") {
      const dir = color === "w" ? -1 : 1;
      const startRow = color === "w" ? 6 : 1;
      const promoRow = color === "w" ? 0 : 7;
      const oneRow = row + dir;
      if (oneRow >= 0 && oneRow < 8) {
        const one = oneRow * 8 + col;
        if ((board[one] ?? "") === "") {
          if (oneRow === promoRow) {
            for (const promo of ["q", "r", "b", "n"])
              push(i, one, { promo });
          } else {
            push(i, one);
            if (row === startRow) {
              const two = (row + 2 * dir) * 8 + col;
              if ((board[two] ?? "") === "")
                push(i, two, { doublePush: true });
            }
          }
        }
        for (const dc of [-1, 1]) {
          const c = col + dc;
          if (c < 0 || c > 7)
            continue;
          const target = oneRow * 8 + c;
          const tp = board[target] ?? "";
          if (tp !== "" && tp[0] === enemy) {
            if (oneRow === promoRow) {
              for (const promo of ["q", "r", "b", "n"])
                push(i, target, { promo, capture: true });
            } else {
              push(i, target, { capture: true });
            }
          } else if (target === state.ep) {
            push(i, target, { capture: true, epCapture: true });
          }
        }
      }
    } else if (type === "n" || type === "k") {
      const deltas = type === "n" ? [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]] : [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
      for (const [dr, dc] of deltas) {
        const r = row + dr;
        const c = col + dc;
        if (r < 0 || r > 7 || c < 0 || c > 7)
          continue;
        const tp = board[r * 8 + c] ?? "";
        if (tp === "" || tp[0] === enemy)
          push(i, r * 8 + c);
      }
      if (type === "k") {
        const home = color === "w" ? 60 : 4;
        if (i === home && !chessSquareAttacked(state, home, enemy)) {
          const rights = state.castling;
          const tryCastle = (right, emptyIdx, transit, dest, side) => {
            if (!rights.includes(right))
              return;
            if (emptyIdx.some((s) => (board[s] ?? "") !== ""))
              return;
            if (transit.some((s) => chessSquareAttacked(state, s, enemy)))
              return;
            push(i, dest, { castle: side });
          };
          if (color === "w") {
            tryCastle("K", [61, 62], [61, 62], 62, "K");
            tryCastle("Q", [59, 58, 57], [59, 58], 58, "Q");
          } else {
            tryCastle("k", [5, 6], [5, 6], 6, "K");
            tryCastle("q", [3, 2, 1], [3, 2], 2, "Q");
          }
        }
      }
    } else {
      const dirs = type === "b" ? [[1, 1], [1, -1], [-1, 1], [-1, -1]] : type === "r" ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [dr, dc] of dirs) {
        let r = row + dr;
        let c = col + dc;
        while (r >= 0 && r < 8 && c >= 0 && c < 8) {
          const target = r * 8 + c;
          const tp = board[target] ?? "";
          if (tp === "")
            push(i, target);
          else {
            if (tp[0] === enemy)
              push(i, target);
            break;
          }
          r += dr;
          c += dc;
        }
      }
    }
  }
  return moves;
}
function chessApplyToState(state, move) {
  const board = [...state.board];
  const piece = board[move.from] ?? "";
  const color = piece[0];
  board[move.from] = "";
  if (move.epCapture) {
    const capturedIdx = color === "w" ? move.to + 8 : move.to - 8;
    board[capturedIdx] = "";
  }
  board[move.to] = move.promo ? `${color}${move.promo}` : piece;
  if (move.castle === "K") {
    const rowBase = color === "w" ? 56 : 0;
    board[rowBase + 5] = board[rowBase + 7] ?? "";
    board[rowBase + 7] = "";
  } else if (move.castle === "Q") {
    const rowBase = color === "w" ? 56 : 0;
    board[rowBase + 3] = board[rowBase + 0] ?? "";
    board[rowBase + 0] = "";
  }
  let castling = state.castling;
  const drop = (ch) => {
    castling = castling.replace(ch, "");
  };
  if (piece === "wk") {
    drop("K");
    drop("Q");
  }
  if (piece === "bk") {
    drop("k");
    drop("q");
  }
  if (move.from === 63 || move.to === 63)
    drop("K");
  if (move.from === 56 || move.to === 56)
    drop("Q");
  if (move.from === 7 || move.to === 7)
    drop("k");
  if (move.from === 0 || move.to === 0)
    drop("q");
  return {
    board,
    turn: color === "w" ? "b" : "w",
    castling,
    ep: move.doublePush ? (move.from + move.to) / 2 : -1,
    half: piece[1] === "p" || move.capture ? 0 : state.half + 1,
    full: color === "b" ? state.full + 1 : state.full
  };
}
function chessLegalMoves(state) {
  const color = state.turn;
  return pseudoMoves(state, color).filter((m) => {
    const next = chessApplyToState(state, m);
    return !chessInCheck(next, color);
  });
}
function chessMoveToString(move) {
  return `${chessSquareName(move.from)}${chessSquareName(move.to)}${move.promo ?? ""}`;
}
function chessFindMove(state, encoded) {
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(encoded))
    return null;
  return chessLegalMoves(state).find((m) => chessMoveToString(m) === encoded) ?? null;
}
function chessReplay(encodedMoves) {
  let state = initialChessState();
  for (const enc of encodedMoves) {
    const move = chessFindMove(state, enc);
    if (!move)
      return null;
    state = chessApplyToState(state, move);
  }
  return state;
}
function chessInsufficientMaterial(state) {
  const pieces = state.board.filter((p) => p !== "" && p[1] !== "k");
  if (pieces.length === 0)
    return true;
  if (pieces.length === 1)
    return pieces[0][1] === "b" || pieces[0][1] === "n";
  return false;
}
function chessStatus(state) {
  const inCheck = chessInCheck(state, state.turn);
  const legal = chessLegalMoves(state);
  if (legal.length > 0) {
    if (state.half >= 100 || chessInsufficientMaterial(state)) {
      return { over: true, result: "draw", winner: null, inCheck };
    }
    return { over: false, inCheck };
  }
  if (inCheck) {
    return { over: true, result: "checkmate", winner: state.turn === "w" ? "b" : "w", inCheck };
  }
  return { over: true, result: "stalemate", winner: null, inCheck };
}
var C4_COLS = 7;
var C4_ROWS = 6;
function initialC4Board() {
  return new Array(C4_COLS * C4_ROWS).fill(0);
}
function c4Apply(board, col, player) {
  if (col < 0 || col >= C4_COLS)
    return null;
  const next = [...board];
  for (let r = C4_ROWS - 1;r >= 0; r--) {
    const idx = r * C4_COLS + col;
    if ((next[idx] ?? 0) === 0) {
      next[idx] = player;
      return next;
    }
  }
  return null;
}
function c4Winner(board) {
  const at = (r, c) => r < 0 || r >= C4_ROWS || c < 0 || c >= C4_COLS ? -1 : board[r * C4_COLS + c] ?? 0;
  for (let r = 0;r < C4_ROWS; r++) {
    for (let c = 0;c < C4_COLS; c++) {
      const p = at(r, c);
      if (p <= 0)
        continue;
      for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
        if (at(r + dr, c + dc) === p && at(r + 2 * dr, c + 2 * dc) === p && at(r + 3 * dr, c + 3 * dc) === p)
          return p;
      }
    }
  }
  return board.every((v) => v !== 0) ? 0 : null;
}
var XO_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6]
];
function xoWinner(board) {
  for (const [a, b, c] of XO_LINES) {
    const v = board[a] ?? 0;
    if (v !== 0 && v === (board[b] ?? 0) && v === (board[c] ?? 0))
      return v;
  }
  return board.every((v) => v !== 0) ? 0 : null;
}
var CK_DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
function ckColorOf(piece) {
  if (piece === "r" || piece === "R")
    return 1;
  if (piece === "b" || piece === "B")
    return 2;
  return 0;
}
function initialCheckersState() {
  const board = new Array(64).fill("");
  for (let row = 0;row < 8; row++) {
    for (let col = 0;col < 8; col++) {
      if ((row + col) % 2 === 0)
        continue;
      if (row < 3)
        board[row * 8 + col] = "b";
      else if (row > 4)
        board[row * 8 + col] = "r";
    }
  }
  return { board, turn: 1 };
}
function ckCrowned(piece, to) {
  const row = Math.floor(to / 8);
  if (piece === "r" && row === 0)
    return "R";
  if (piece === "b" && row === 7)
    return "B";
  return piece;
}
function ckJumpsFrom(board, idx) {
  const color = ckColorOf(board[idx] ?? "");
  if (color === 0)
    return [];
  const row = Math.floor(idx / 8);
  const col = idx % 8;
  const out = [];
  for (const [dr, dc] of CK_DIRS) {
    const midR = row + dr;
    const midC = col + dc;
    const toR = row + 2 * dr;
    const toC = col + 2 * dc;
    if (toR < 0 || toR > 7 || toC < 0 || toC > 7)
      continue;
    const midColor = ckColorOf(board[midR * 8 + midC] ?? "");
    if (midColor === 0 || midColor === color)
      continue;
    if ((board[toR * 8 + toC] ?? "") !== "")
      continue;
    out.push({ to: toR * 8 + toC, jumped: midR * 8 + midC });
  }
  return out;
}
function ckStepsFrom(board, idx) {
  const piece = board[idx] ?? "";
  const color = ckColorOf(piece);
  if (color === 0)
    return [];
  const isKing = piece === "R" || piece === "B";
  const row = Math.floor(idx / 8);
  const col = idx % 8;
  const dirs = isKing ? CK_DIRS : CK_DIRS.filter(([dr]) => color === 1 ? dr === -1 : dr === 1);
  const out = [];
  for (const [dr, dc] of dirs) {
    const r = row + dr;
    const c = col + dc;
    if (r < 0 || r > 7 || c < 0 || c > 7)
      continue;
    if ((board[r * 8 + c] ?? "") === "")
      out.push(r * 8 + c);
  }
  return out;
}
function ckApplyHop(state, from, to) {
  const board = [...state.board];
  const piece = board[from] ?? "";
  board[from] = "";
  if (Math.abs(Math.floor(from / 8) - Math.floor(to / 8)) === 2) {
    board[(from + to) / 2] = "";
  }
  board[to] = ckCrowned(piece, to);
  return { board, turn: state.turn };
}
function ckChainsFrom(board, idx) {
  const results = [];
  const walk = (b, cur, path) => {
    const jumps = ckJumpsFrom(b, cur);
    if (jumps.length === 0) {
      if (path.length > 1)
        results.push(path);
      return;
    }
    for (const j of jumps) {
      const piece = b[cur] ?? "";
      const nb = [...b];
      nb[cur] = "";
      nb[j.jumped] = "";
      nb[j.to] = ckCrowned(piece, j.to);
      const newPath = [...path, j.to];
      if (nb[j.to] !== piece) {
        results.push(newPath);
        continue;
      }
      walk(nb, j.to, newPath);
    }
  };
  walk(board, idx, [idx]);
  return results;
}
function ckLegalMoves(state) {
  const captures = [];
  const steps = [];
  for (let i = 0;i < 64; i++) {
    if (ckColorOf(state.board[i] ?? "") !== state.turn)
      continue;
    captures.push(...ckChainsFrom(state.board, i));
    for (const to of ckStepsFrom(state.board, i))
      steps.push([i, to]);
  }
  return captures.length > 0 ? captures : steps;
}
function ckMoveToString(path) {
  return path.join("-");
}
function ckApplyMove(state, path) {
  let s = state;
  for (let i = 0;i + 1 < path.length; i++)
    s = ckApplyHop(s, path[i], path[i + 1]);
  return { board: s.board, turn: state.turn === 1 ? 2 : 1 };
}
function ckFindMove(state, encoded) {
  if (!/^\d{1,2}(-\d{1,2})+$/.test(encoded))
    return null;
  return ckLegalMoves(state).find((m) => ckMoveToString(m) === encoded) ?? null;
}
function ckReplay(encodedMoves) {
  let state = initialCheckersState();
  for (const enc of encodedMoves) {
    const move = ckFindMove(state, enc);
    if (!move)
      return null;
    state = ckApplyMove(state, move);
  }
  return state;
}
function ckStatus(state) {
  if (ckLegalMoves(state).length > 0)
    return { over: false, winner: null };
  return { over: true, winner: state.turn === 1 ? 2 : 1 };
}
function initialOthelloBoard() {
  const board = new Array(64).fill(0);
  board[27] = 2;
  board[28] = 1;
  board[35] = 1;
  board[36] = 2;
  return board;
}
var OT_DIRS = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1]
];
function otFlips(board, cell, player) {
  if ((board[cell] ?? 0) !== 0)
    return null;
  const other = player === 1 ? 2 : 1;
  const row = Math.floor(cell / 8);
  const col = cell % 8;
  const flips = [];
  for (const [dr, dc] of OT_DIRS) {
    const line = [];
    let r = row + dr;
    let c = col + dc;
    while (r >= 0 && r < 8 && c >= 0 && c < 8 && (board[r * 8 + c] ?? 0) === other) {
      line.push(r * 8 + c);
      r += dr;
      c += dc;
    }
    if (line.length > 0 && r >= 0 && r < 8 && c >= 0 && c < 8 && (board[r * 8 + c] ?? 0) === player) {
      flips.push(...line);
    }
  }
  return flips.length > 0 ? flips : null;
}
function otLegalMoves(board, player) {
  const out = [];
  for (let i = 0;i < 64; i++)
    if (otFlips(board, i, player) !== null)
      out.push(i);
  return out;
}
function otApply(board, cell, player) {
  const flips = otFlips(board, cell, player);
  if (flips === null)
    return null;
  const next = [...board];
  next[cell] = player;
  for (const f of flips)
    next[f] = player;
  return next;
}
function otCount(board) {
  let p1 = 0;
  let p2 = 0;
  for (const v of board) {
    if (v === 1)
      p1++;
    else if (v === 2)
      p2++;
  }
  return { p1, p2 };
}
function otWinner(board) {
  if (otLegalMoves(board, 1).length > 0 || otLegalMoves(board, 2).length > 0)
    return null;
  const { p1, p2 } = otCount(board);
  return p1 === p2 ? 0 : p1 > p2 ? 1 : 2;
}
function otReplay(encodedMoves) {
  let board = initialOthelloBoard();
  let turn = 1;
  for (const enc of encodedMoves) {
    if (enc === "pass") {
      if (otWinner(board) !== null)
        return null;
      if (otLegalMoves(board, turn).length > 0)
        return null;
      turn = turn === 1 ? 2 : 1;
      continue;
    }
    if (!/^\d{1,2}$/.test(enc))
      return null;
    const next = otApply(board, Number(enc), turn);
    if (!next)
      return null;
    board = next;
    turn = turn === 1 ? 2 : 1;
  }
  return { board, turn };
}
var GM_SIZE = 9;
var GM_DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];
function gmWinLine(board, player) {
  for (let r = 0;r < GM_SIZE; r++) {
    for (let c = 0;c < GM_SIZE; c++) {
      if ((board[r * GM_SIZE + c] ?? 0) !== player)
        continue;
      for (const [dr, dc] of GM_DIRS) {
        const line = [r * GM_SIZE + c];
        let rr = r + dr;
        let cc = c + dc;
        while (rr >= 0 && rr < GM_SIZE && cc >= 0 && cc < GM_SIZE && (board[rr * GM_SIZE + cc] ?? 0) === player) {
          line.push(rr * GM_SIZE + cc);
          rr += dr;
          cc += dc;
        }
        if (line.length >= 5)
          return line;
      }
    }
  }
  return null;
}
function gmWinner(board) {
  if (gmWinLine(board, 1))
    return 1;
  if (gmWinLine(board, 2))
    return 2;
  return board.every((v) => v !== 0) ? 0 : null;
}
function gmApply(board, cell, player) {
  if (cell < 0 || cell >= GM_SIZE * GM_SIZE || (board[cell] ?? 0) !== 0)
    return null;
  const next = [...board];
  next[cell] = player;
  return next;
}
function initialMancalaState() {
  return { pits: [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0], turn: 1 };
}
function mcStoreOf(player) {
  return player === 1 ? 6 : 13;
}
function mcPitsOf(player) {
  return player === 1 ? [0, 1, 2, 3, 4, 5] : [7, 8, 9, 10, 11, 12];
}
function mcWinner(state) {
  const sideEmpty = (p) => mcPitsOf(p).every((i) => (state.pits[i] ?? 0) === 0);
  if (!sideEmpty(1) || !sideEmpty(2))
    return null;
  const s1 = state.pits[6] ?? 0;
  const s2 = state.pits[13] ?? 0;
  return s1 === s2 ? 0 : s1 > s2 ? 1 : 2;
}
function mcApplyMove(state, pit) {
  const player = state.turn;
  if (!mcPitsOf(player).includes(pit) || (state.pits[pit] ?? 0) === 0)
    return null;
  if (mcWinner(state) !== null)
    return null;
  const pits = [...state.pits];
  const myStore = mcStoreOf(player);
  const oppStore = mcStoreOf(player === 1 ? 2 : 1);
  let stones = pits[pit] ?? 0;
  pits[pit] = 0;
  let idx = pit;
  let last = pit;
  while (stones > 0) {
    idx = (idx + 1) % 14;
    if (idx === oppStore)
      continue;
    pits[idx] = (pits[idx] ?? 0) + 1;
    last = idx;
    stones--;
  }
  if (mcPitsOf(player).includes(last) && (pits[last] ?? 0) === 1) {
    const opposite = 12 - last;
    if ((pits[opposite] ?? 0) > 0) {
      pits[myStore] = (pits[myStore] ?? 0) + 1 + (pits[opposite] ?? 0);
      pits[last] = 0;
      pits[opposite] = 0;
    }
  }
  const empty = (p) => mcPitsOf(p).every((i) => (pits[i] ?? 0) === 0);
  if (empty(1) || empty(2)) {
    for (const p of [1, 2]) {
      const store = mcStoreOf(p);
      for (const i of mcPitsOf(p)) {
        pits[store] = (pits[store] ?? 0) + (pits[i] ?? 0);
        pits[i] = 0;
      }
    }
  }
  const extraTurn = last === myStore;
  return { pits, turn: extraTurn ? player : player === 1 ? 2 : 1 };
}
function mcReplay(encodedMoves) {
  let state = initialMancalaState();
  for (const enc of encodedMoves) {
    if (!/^\d{1,2}$/.test(enc))
      return null;
    const next = mcApplyMove(state, Number(enc));
    if (!next)
      return null;
    state = next;
  }
  return state;
}
var DB_BOXES = 4;
var DB_EDGES = 40;
function initialDotsState() {
  return { edges: new Array(DB_EDGES).fill(false), boxes: new Array(DB_BOXES * DB_BOXES).fill(0), turn: 1 };
}
function dbHEdge(row, col) {
  return row * 4 + col;
}
function dbVEdge(row, col) {
  return 20 + row * 5 + col;
}
function dbBoxEdges(row, col) {
  return [dbHEdge(row, col), dbHEdge(row + 1, col), dbVEdge(row, col), dbVEdge(row, col + 1)];
}
function dbEdgeBoxes(edge) {
  const out = [];
  for (let r = 0;r < DB_BOXES; r++) {
    for (let c = 0;c < DB_BOXES; c++) {
      if (dbBoxEdges(r, c).includes(edge))
        out.push(r * DB_BOXES + c);
    }
  }
  return out;
}
function dbBoxCounts(state) {
  let p1 = 0;
  let p2 = 0;
  for (const v of state.boxes) {
    if (v === 1)
      p1++;
    else if (v === 2)
      p2++;
  }
  return { p1, p2 };
}
function dbWinner(state) {
  if (state.edges.some((e) => !e))
    return null;
  const { p1, p2 } = dbBoxCounts(state);
  return p1 === p2 ? 0 : p1 > p2 ? 1 : 2;
}
function dbApplyMove(state, edge) {
  if (edge < 0 || edge >= DB_EDGES || state.edges[edge])
    return null;
  if (dbWinner(state) !== null)
    return null;
  const edges = [...state.edges];
  edges[edge] = true;
  const boxes = [...state.boxes];
  let claimed = 0;
  for (const box of dbEdgeBoxes(edge)) {
    if ((boxes[box] ?? 0) !== 0)
      continue;
    const r = Math.floor(box / DB_BOXES);
    const c = box % DB_BOXES;
    if (dbBoxEdges(r, c).every((e) => edges[e])) {
      boxes[box] = state.turn;
      claimed++;
    }
  }
  return { edges, boxes, turn: claimed > 0 ? state.turn : state.turn === 1 ? 2 : 1 };
}
function dbReplay(encodedMoves) {
  let state = initialDotsState();
  for (const enc of encodedMoves) {
    if (!/^\d{1,2}$/.test(enc))
      return null;
    const next = dbApplyMove(state, Number(enc));
    if (!next)
      return null;
    state = next;
  }
  return state;
}
function initialBreakthroughState() {
  const board = new Array(64).fill(0);
  for (let i = 0;i < 16; i++)
    board[i] = 2;
  for (let i = 48;i < 64; i++)
    board[i] = 1;
  return { board, turn: 1 };
}
function btLegalMoves(state) {
  const moves = [];
  const me = state.turn;
  const dir = me === 1 ? -1 : 1;
  for (let i = 0;i < 64; i++) {
    if ((state.board[i] ?? 0) !== me)
      continue;
    const row = Math.floor(i / 8);
    const col = i % 8;
    const r = row + dir;
    if (r < 0 || r > 7)
      continue;
    for (const dc of [0, -1, 1]) {
      const c = col + dc;
      if (c < 0 || c > 7)
        continue;
      const to = r * 8 + c;
      const v = state.board[to] ?? 0;
      if (dc === 0) {
        if (v === 0)
          moves.push({ from: i, to });
      } else if (v !== me) {
        moves.push({ from: i, to });
      }
    }
  }
  return moves;
}
function btMoveToString(move) {
  return `${move.from}-${move.to}`;
}
function btApplyMove(state, move) {
  const board = [...state.board];
  board[move.to] = board[move.from] ?? state.turn;
  board[move.from] = 0;
  return { board, turn: state.turn === 1 ? 2 : 1 };
}
function btFindMove(state, encoded) {
  if (!/^\d{1,2}-\d{1,2}$/.test(encoded))
    return null;
  return btLegalMoves(state).find((m) => btMoveToString(m) === encoded) ?? null;
}
function btReplay(encodedMoves) {
  let state = initialBreakthroughState();
  for (const enc of encodedMoves) {
    const move = btFindMove(state, enc);
    if (!move)
      return null;
    state = btApplyMove(state, move);
  }
  return state;
}
function btWinner(state) {
  for (let c = 0;c < 8; c++) {
    if ((state.board[c] ?? 0) === 1)
      return 1;
    if ((state.board[56 + c] ?? 0) === 2)
      return 2;
  }
  let p1 = 0;
  let p2 = 0;
  for (const v of state.board) {
    if (v === 1)
      p1++;
    else if (v === 2)
      p2++;
  }
  if (p2 === 0)
    return 1;
  if (p1 === 0)
    return 2;
  if (btLegalMoves(state).length === 0)
    return state.turn === 1 ? 2 : 1;
  return null;
}
function initialUltimateState() {
  return { cells: new Array(81).fill(0), turn: 1, forced: -1 };
}
function utMiniWinner(cells, b) {
  const base = b * 9;
  for (const [a, bb, c] of XO_LINES) {
    const v = cells[base + a] ?? 0;
    if (v !== 0 && v === (cells[base + bb] ?? 0) && v === (cells[base + c] ?? 0))
      return v;
  }
  return 0;
}
function utMiniDone(cells, b) {
  if (utMiniWinner(cells, b) !== 0)
    return true;
  for (let i = 0;i < 9; i++)
    if ((cells[b * 9 + i] ?? 0) === 0)
      return false;
  return true;
}
function utMeta(cells) {
  return Array.from({ length: 9 }, (_, b) => utMiniWinner(cells, b));
}
function utWinner(state) {
  const meta = utMeta(state.cells);
  for (const [a, b, c] of XO_LINES) {
    const v = meta[a] ?? 0;
    if (v !== 0 && v === (meta[b] ?? 0) && v === (meta[c] ?? 0))
      return v;
  }
  for (let b = 0;b < 9; b++)
    if (!utMiniDone(state.cells, b))
      return null;
  return 0;
}
function utLegalMoves(state) {
  if (utWinner(state) !== null)
    return [];
  const out = [];
  const boards = state.forced >= 0 && !utMiniDone(state.cells, state.forced) ? [state.forced] : [0, 1, 2, 3, 4, 5, 6, 7, 8];
  for (const b of boards) {
    if (utMiniDone(state.cells, b))
      continue;
    for (let i = 0;i < 9; i++) {
      const idx = b * 9 + i;
      if ((state.cells[idx] ?? 0) === 0)
        out.push(idx);
    }
  }
  return out;
}
function utApply(state, cell) {
  if (!utLegalMoves(state).includes(cell))
    return null;
  const cells = [...state.cells];
  cells[cell] = state.turn;
  const target = cell % 9;
  return {
    cells,
    turn: state.turn === 1 ? 2 : 1,
    forced: utMiniDone(cells, target) ? -1 : target
  };
}
function utReplay(encodedMoves) {
  let state = initialUltimateState();
  for (const enc of encodedMoves) {
    if (!/^\d{1,2}$/.test(enc))
      return null;
    const next = utApply(state, Number(enc));
    if (!next)
      return null;
    state = next;
  }
  return state;
}
function initialQuoridorState() {
  return {
    p1: 76,
    p2: 4,
    hWalls: new Array(64).fill(false),
    vWalls: new Array(64).fill(false),
    wallsLeft: [10, 10],
    turn: 1
  };
}
function qrEdgeBlocked(state, a, b) {
  const ar = Math.floor(a / 9);
  const ac = a % 9;
  const br = Math.floor(b / 9);
  const bc = b % 9;
  if (ar === br) {
    const c = Math.min(ac, bc);
    if (state.vWalls[ar * 8 + c])
      return true;
    if (ar > 0 && (state.vWalls[(ar - 1) * 8 + c] ?? false))
      return true;
    return false;
  }
  const r = Math.min(ar, br);
  if (state.hWalls[r * 8 + ac])
    return true;
  if (ac > 0 && (state.hWalls[r * 8 + ac - 1] ?? false))
    return true;
  return false;
}
function qrNeighbors(state, cell) {
  const r = Math.floor(cell / 9);
  const c = cell % 9;
  const out = [];
  for (const [rr, cc] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
    if (rr < 0 || rr > 8 || cc < 0 || cc > 8)
      continue;
    const n = rr * 9 + cc;
    if (!qrEdgeBlocked(state, cell, n))
      out.push(n);
  }
  return out;
}
function qrShortest(state, player) {
  const start = player === 1 ? state.p1 : state.p2;
  const goalRow = player === 1 ? 0 : 8;
  if (Math.floor(start / 9) === goalRow)
    return 0;
  const dist = new Array(81).fill(-1);
  dist[start] = 0;
  const queue = [start];
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const n of qrNeighbors(state, cur)) {
      if ((dist[n] ?? -1) !== -1)
        continue;
      dist[n] = (dist[cur] ?? 0) + 1;
      if (Math.floor(n / 9) === goalRow)
        return dist[n];
      queue.push(n);
    }
  }
  return -1;
}
function qrWinner(state) {
  if (Math.floor(state.p1 / 9) === 0)
    return 1;
  if (Math.floor(state.p2 / 9) === 8)
    return 2;
  return null;
}
function qrPawnMoves(state) {
  const me = state.turn === 1 ? state.p1 : state.p2;
  const opp = state.turn === 1 ? state.p2 : state.p1;
  const out = [];
  for (const n of qrNeighbors(state, me)) {
    if (n !== opp) {
      out.push(n);
      continue;
    }
    const dr = Math.floor(n / 9) - Math.floor(me / 9);
    const dc = n % 9 - me % 9;
    const jr = Math.floor(n / 9) + dr;
    const jc = n % 9 + dc;
    let jumped = false;
    if (jr >= 0 && jr <= 8 && jc >= 0 && jc <= 8) {
      const land = jr * 9 + jc;
      if (!qrEdgeBlocked(state, n, land)) {
        out.push(land);
        jumped = true;
      }
    }
    if (!jumped) {
      for (const s of qrNeighbors(state, n)) {
        if (s !== me && s !== n && !out.includes(s))
          out.push(s);
      }
    }
  }
  return out;
}
function qrWallLegal(state, kind, idx) {
  if (idx < 0 || idx > 63)
    return false;
  if ((state.wallsLeft[state.turn - 1] ?? 0) <= 0)
    return false;
  const c = idx % 8;
  if (kind === "h") {
    if (state.hWalls[idx] || state.vWalls[idx])
      return false;
    if (c > 0 && (state.hWalls[idx - 1] ?? false))
      return false;
    if (c < 7 && (state.hWalls[idx + 1] ?? false))
      return false;
  } else {
    if (state.vWalls[idx] || state.hWalls[idx])
      return false;
    if (idx >= 8 && (state.vWalls[idx - 8] ?? false))
      return false;
    if (idx < 56 && (state.vWalls[idx + 8] ?? false))
      return false;
  }
  const trial = {
    ...state,
    hWalls: [...state.hWalls],
    vWalls: [...state.vWalls]
  };
  if (kind === "h")
    trial.hWalls[idx] = true;
  else
    trial.vWalls[idx] = true;
  return qrShortest(trial, 1) !== -1 && qrShortest(trial, 2) !== -1;
}
function qrLegalMoves(state) {
  if (qrWinner(state) !== null)
    return [];
  const out = qrPawnMoves(state).map((cell) => `m${cell}`);
  if ((state.wallsLeft[state.turn - 1] ?? 0) > 0) {
    for (let i = 0;i < 64; i++) {
      if (qrWallLegal(state, "h", i))
        out.push(`h${i}`);
      if (qrWallLegal(state, "v", i))
        out.push(`v${i}`);
    }
  }
  return out;
}
function qrApplyMove(state, encoded) {
  if (!/^[mhv]\d{1,2}$/.test(encoded))
    return null;
  if (!qrLegalMoves(state).includes(encoded))
    return null;
  const next = {
    p1: state.p1,
    p2: state.p2,
    hWalls: [...state.hWalls],
    vWalls: [...state.vWalls],
    wallsLeft: [state.wallsLeft[0] ?? 0, state.wallsLeft[1] ?? 0],
    turn: state.turn === 1 ? 2 : 1
  };
  const idx = Number(encoded.slice(1));
  if (encoded[0] === "m") {
    if (state.turn === 1)
      next.p1 = idx;
    else
      next.p2 = idx;
  } else {
    if (encoded[0] === "h")
      next.hWalls[idx] = true;
    else
      next.vWalls[idx] = true;
    next.wallsLeft[state.turn - 1] = (next.wallsLeft[state.turn - 1] ?? 0) - 1;
  }
  return next;
}
function qrReplay(encodedMoves) {
  let state = initialQuoridorState();
  for (const enc of encodedMoves) {
    const next = qrApplyMove(state, enc);
    if (!next)
      return null;
    state = next;
  }
  return state;
}
var SL_LADDERS = {
  2: 38,
  4: 14,
  9: 31,
  21: 42,
  28: 84,
  36: 44,
  51: 67,
  71: 91,
  80: 100
};
var SL_SNAKES = {
  16: 6,
  47: 26,
  49: 11,
  56: 53,
  62: 19,
  64: 60,
  87: 24,
  93: 73,
  95: 75,
  98: 78
};
function initialSnakesState() {
  return { pos: [0, 0], turn: 1, rolls: 0, lastDice: 0 };
}
function slDice(state) {
  const s = `emtehanak-snakes:${state.pos[0]},${state.pos[1]},${state.turn},${state.rolls}`;
  let h = 2166136261;
  for (let i = 0;i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % 6 + 1;
}
function slWinner(state) {
  if (state.pos[0] === 100)
    return 1;
  if (state.pos[1] === 100)
    return 2;
  return null;
}
function slApplyRoll(state) {
  if (slWinner(state) !== null)
    return null;
  const d = slDice(state);
  const me = state.turn;
  let target = (state.pos[me - 1] ?? 0) + d;
  if (target > 100)
    target = 100 - (target - 100);
  target = SL_LADDERS[target] ?? SL_SNAKES[target] ?? target;
  const pos = [state.pos[0] ?? 0, state.pos[1] ?? 0];
  pos[me - 1] = target;
  return {
    pos,
    turn: target === 100 || d === 6 ? me : me === 1 ? 2 : 1,
    rolls: state.rolls + 1,
    lastDice: d
  };
}
function slReplay(encodedMoves) {
  let state = initialSnakesState();
  for (const enc of encodedMoves) {
    if (enc !== "roll")
      return null;
    const next = slApplyRoll(state);
    if (!next)
      return null;
    state = next;
  }
  return state;
}
function boardTurnOf(moveCount) {
  return moveCount % 2 === 0 ? "host" : "guest";
}
function boardSideToMove(game, moves) {
  switch (game) {
    case "chess": {
      const state = chessReplay(moves);
      return state ? state.turn === "w" ? "host" : "guest" : null;
    }
    case "checkers": {
      const state = ckReplay(moves);
      return state ? state.turn === 1 ? "host" : "guest" : null;
    }
    case "othello": {
      const state = otReplay(moves);
      return state ? state.turn === 1 ? "host" : "guest" : null;
    }
    case "mancala": {
      const state = mcReplay(moves);
      return state ? state.turn === 1 ? "host" : "guest" : null;
    }
    case "dots": {
      const state = dbReplay(moves);
      return state ? state.turn === 1 ? "host" : "guest" : null;
    }
    case "snakes": {
      const state = slReplay(moves);
      return state ? state.turn === 1 ? "host" : "guest" : null;
    }
    default:
      return boardTurnOf(moves.length);
  }
}
function boardApplyEncoded(game, moves, encoded) {
  const side = boardTurnOf(moves.length);
  const playerNum = side === "host" ? 1 : 2;
  if (game === "chess") {
    const state = chessReplay(moves);
    if (!state)
      return null;
    if (chessStatus(state).over)
      return null;
    const move = chessFindMove(state, encoded);
    if (!move)
      return null;
    const next = chessApplyToState(state, move);
    const status = chessStatus(next);
    const nextMoves = [...moves, encoded];
    if (!status.over)
      return { moves: nextMoves, over: false, winnerSide: null };
    if (status.result === "checkmate") {
      return { moves: nextMoves, over: true, winnerSide: status.winner === "w" ? "host" : "guest" };
    }
    return { moves: nextMoves, over: true, winnerSide: "draw" };
  }
  if (game === "connect4") {
    if (!/^[0-6]$/.test(encoded))
      return null;
    let board = initialC4Board();
    for (let i = 0;i < moves.length; i++) {
      const applied = c4Apply(board, Number(moves[i]), i % 2 === 0 ? 1 : 2);
      if (!applied)
        return null;
      board = applied;
    }
    if (c4Winner(board) !== null)
      return null;
    const next = c4Apply(board, Number(encoded), playerNum);
    if (!next)
      return null;
    const winner = c4Winner(next);
    const nextMoves = [...moves, encoded];
    if (winner === null)
      return { moves: nextMoves, over: false, winnerSide: null };
    return { moves: nextMoves, over: true, winnerSide: winner === 0 ? "draw" : winner === 1 ? "host" : "guest" };
  }
  if (game === "checkers") {
    const state = ckReplay(moves);
    if (!state)
      return null;
    if (ckStatus(state).over)
      return null;
    const move = ckFindMove(state, encoded);
    if (!move)
      return null;
    const next = ckApplyMove(state, move);
    const status = ckStatus(next);
    const nextMoves = [...moves, encoded];
    if (!status.over)
      return { moves: nextMoves, over: false, winnerSide: null };
    return { moves: nextMoves, over: true, winnerSide: status.winner === 1 ? "host" : "guest" };
  }
  if (game === "othello") {
    const state = otReplay(moves);
    if (!state)
      return null;
    if (otWinner(state.board) !== null)
      return null;
    const nextMoves = [...moves, encoded];
    if (encoded === "pass") {
      if (otLegalMoves(state.board, state.turn).length > 0)
        return null;
      return { moves: nextMoves, over: false, winnerSide: null };
    }
    if (!/^\d{1,2}$/.test(encoded))
      return null;
    const next = otApply(state.board, Number(encoded), state.turn);
    if (!next)
      return null;
    const winner = otWinner(next);
    if (winner === null)
      return { moves: nextMoves, over: false, winnerSide: null };
    return { moves: nextMoves, over: true, winnerSide: winner === 0 ? "draw" : winner === 1 ? "host" : "guest" };
  }
  if (game === "gomoku") {
    if (!/^\d{1,2}$/.test(encoded))
      return null;
    const board = new Array(GM_SIZE * GM_SIZE).fill(0);
    for (let i = 0;i < moves.length; i++) {
      const cell = Number(moves[i]);
      if ((board[cell] ?? 0) !== 0)
        return null;
      board[cell] = i % 2 === 0 ? 1 : 2;
    }
    if (gmWinner(board) !== null)
      return null;
    const next = gmApply(board, Number(encoded), playerNum);
    if (!next)
      return null;
    const winner = gmWinner(next);
    const nextMoves = [...moves, encoded];
    if (winner === null)
      return { moves: nextMoves, over: false, winnerSide: null };
    return { moves: nextMoves, over: true, winnerSide: winner === 0 ? "draw" : winner === 1 ? "host" : "guest" };
  }
  if (game === "mancala") {
    const state = mcReplay(moves);
    if (!state)
      return null;
    if (mcWinner(state) !== null)
      return null;
    if (!/^\d{1,2}$/.test(encoded))
      return null;
    const next = mcApplyMove(state, Number(encoded));
    if (!next)
      return null;
    const winner = mcWinner(next);
    const nextMoves = [...moves, encoded];
    if (winner === null)
      return { moves: nextMoves, over: false, winnerSide: null };
    return { moves: nextMoves, over: true, winnerSide: winner === 0 ? "draw" : winner === 1 ? "host" : "guest" };
  }
  if (game === "dots") {
    const state = dbReplay(moves);
    if (!state)
      return null;
    if (dbWinner(state) !== null)
      return null;
    if (!/^\d{1,2}$/.test(encoded))
      return null;
    const next = dbApplyMove(state, Number(encoded));
    if (!next)
      return null;
    const winner = dbWinner(next);
    const nextMoves = [...moves, encoded];
    if (winner === null)
      return { moves: nextMoves, over: false, winnerSide: null };
    return { moves: nextMoves, over: true, winnerSide: winner === 0 ? "draw" : winner === 1 ? "host" : "guest" };
  }
  if (game === "breakthrough") {
    const state = btReplay(moves);
    if (!state)
      return null;
    if (btWinner(state) !== null)
      return null;
    const move = btFindMove(state, encoded);
    if (!move)
      return null;
    const next = btApplyMove(state, move);
    const winner = btWinner(next);
    const nextMoves = [...moves, encoded];
    if (winner === null)
      return { moves: nextMoves, over: false, winnerSide: null };
    return { moves: nextMoves, over: true, winnerSide: winner === 1 ? "host" : "guest" };
  }
  if (game === "ultimate") {
    const state = utReplay(moves);
    if (!state)
      return null;
    if (utWinner(state) !== null)
      return null;
    if (!/^\d{1,2}$/.test(encoded))
      return null;
    const next = utApply(state, Number(encoded));
    if (!next)
      return null;
    const winner = utWinner(next);
    const nextMoves = [...moves, encoded];
    if (winner === null)
      return { moves: nextMoves, over: false, winnerSide: null };
    return { moves: nextMoves, over: true, winnerSide: winner === 0 ? "draw" : winner === 1 ? "host" : "guest" };
  }
  if (game === "quoridor") {
    const state = qrReplay(moves);
    if (!state)
      return null;
    if (qrWinner(state) !== null)
      return null;
    const next = qrApplyMove(state, encoded);
    if (!next)
      return null;
    const winner = qrWinner(next);
    const nextMoves = [...moves, encoded];
    if (winner === null)
      return { moves: nextMoves, over: false, winnerSide: null };
    return { moves: nextMoves, over: true, winnerSide: winner === 1 ? "host" : "guest" };
  }
  if (game === "snakes") {
    const state = slReplay(moves);
    if (!state)
      return null;
    if (slWinner(state) !== null)
      return null;
    if (encoded !== "roll")
      return null;
    const next = slApplyRoll(state);
    if (!next)
      return null;
    const winner = slWinner(next);
    const nextMoves = [...moves, encoded];
    if (winner === null)
      return { moves: nextMoves, over: false, winnerSide: null };
    return { moves: nextMoves, over: true, winnerSide: winner === 1 ? "host" : "guest" };
  }
  if (!/^[0-8]$/.test(encoded))
    return null;
  const board = new Array(9).fill(0);
  for (let i = 0;i < moves.length; i++) {
    const cell = Number(moves[i]);
    if ((board[cell] ?? 0) !== 0)
      return null;
    board[cell] = i % 2 === 0 ? 1 : 2;
  }
  if (xoWinner(board) !== null)
    return null;
  const cell = Number(encoded);
  if ((board[cell] ?? 0) !== 0)
    return null;
  board[cell] = playerNum;
  const winner = xoWinner(board);
  const nextMoves = [...moves, encoded];
  if (winner === null)
    return { moves: nextMoves, over: false, winnerSide: null };
  return { moves: nextMoves, over: true, winnerSide: winner === 0 ? "draw" : winner === 1 ? "host" : "guest" };
}

// src/actions.ts
var questionSchema = object({
  q: string2(),
  options: array(string2()),
  answer: number2().int(),
  why: string2(),
  ref: string2().optional(),
  unit: string2().optional(),
  track: string2().optional()
});
var detailItemSchema = questionSchema.extend({
  chosen: number2().int().nullable()
});
var smartNoteSchema = object({
  id: number2().int(),
  title: string2(),
  sourceKind: _enum(["typed", "photo"]),
  sourceText: string2(),
  summary: string2(),
  keyPoints: array(string2()),
  questions: array(object({
    q: string2(),
    options: array(string2()),
    answer: number2().int(),
    why: string2()
  })),
  cards: array(object({ front: string2(), back: string2() })),
  createdAt: number2()
});
function parseJsonArray(json) {
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
var lessonDialogueLineSchema = object({
  speaker: _enum(["teacher", "student"]),
  text: string2()
});
var lessonDialogueSchema = object({
  id: number2().int(),
  bankId: string2(),
  topic: string2(),
  lang: _enum(["ar", "en"]),
  questionCount: number2().int(),
  keyPoints: array(string2()),
  lines: array(lessonDialogueLineSchema),
  createdAt: number2()
});
function dialogueLinesOf(row) {
  return parseJsonArray(row.linesJson).map((raw) => {
    const l = raw ?? {};
    return {
      speaker: l.speaker === "student" ? "student" : "teacher",
      text: typeof l.text === "string" ? l.text : ""
    };
  }).filter((l) => l.text.trim().length > 0);
}
function smartNoteOf(row) {
  const questions = parseJsonArray(row.questionsJson).map((raw) => {
    const q = raw ?? {};
    return {
      q: typeof q.q === "string" ? q.q : "",
      options: Array.isArray(q.options) ? q.options.filter((o) => typeof o === "string") : [],
      answer: typeof q.answer === "number" ? q.answer : 0,
      why: typeof q.why === "string" ? q.why : ""
    };
  }).filter((q) => q.q && q.options.length === 4);
  const cards = parseJsonArray(row.cardsJson).map((raw) => {
    const c = raw ?? {};
    return {
      front: typeof c.front === "string" ? c.front : "",
      back: typeof c.back === "string" ? c.back : ""
    };
  }).filter((c) => c.front && c.back);
  const keyPoints = parseJsonArray(row.keyPointsJson).filter((k) => typeof k === "string" && k.trim().length > 0);
  return {
    id: row.id,
    title: row.title,
    sourceKind: row.sourceKind,
    sourceText: row.sourceText,
    summary: row.summary,
    keyPoints,
    questions,
    cards,
    createdAt: row.createdAt.getTime()
  };
}
var attemptSummarySchema = object({
  id: number2(),
  bankId: string2(),
  stage: string2(),
  grade: string2(),
  subject: string2(),
  topic: string2().nullable(),
  mode: _enum(["exam", "practice"]),
  total: number2(),
  correct: number2(),
  scorePct: number2(),
  durationSec: number2(),
  timeLimitSec: number2().nullable(),
  createdAt: string2()
});
var statsSchema = object({
  exams: number2(),
  questionsAnswered: number2(),
  correctTotal: number2(),
  avgPct: number2(),
  bestPct: number2()
});
var publicUserSchema = object({
  id: number2(),
  accountId: string2(),
  supabaseId: string2().nullable(),
  name: string2(),
  identifier: string2(),
  identifierType: _enum(["email", "phone"]),
  role: _enum(["student", "parent", "teacher", "admin"]),
  stage: string2().nullable(),
  grade: string2().nullable(),
  linkCode: string2(),
  createdAt: string2(),
  banned: boolean2(),
  bannedAt: string2().nullable(),
  banReason: string2().nullable(),
  avatarPreset: string2().nullable(),
  avatarUrl: string2().nullable(),
  profileStyle: string2().nullable(),
  companionHat: string2().nullable(),
  companionOutfit: string2().nullable(),
  companionAccessory: string2().nullable(),
  robotOutfit: string2().nullable(),
  robotColor: string2().nullable(),
  robotAnim: string2().nullable(),
  robotHat: string2().nullable(),
  robotAccessory: string2().nullable(),
  robotEffect: string2().nullable()
});
var authResultSchema = object({
  ok: boolean2(),
  error: string2().nullable(),
  token: string2().nullable(),
  user: publicUserSchema.nullable(),
  claimed: number2(),
  requiresVerification: boolean2(),
  verificationChannel: _enum(["supabase", "local"]).nullable(),
  verificationCode: string2().nullable(),
  verificationBackupCode: string2().nullable(),
  verificationExpiresInMinutes: number2().nullable(),
  verificationRetryAfterSeconds: number2().nullable()
});
function toSummary(row) {
  return {
    id: row.id,
    bankId: row.bankId,
    stage: row.stage,
    grade: row.grade,
    subject: row.subject,
    topic: row.topic ?? null,
    mode: row.mode,
    total: row.total,
    correct: row.correct,
    scorePct: row.scorePct,
    durationSec: row.durationSec,
    timeLimitSec: row.timeLimitSec,
    createdAt: row.createdAt.toISOString()
  };
}
function toPublicUser(row) {
  return {
    id: row.id,
    accountId: row.accountId ?? "",
    supabaseId: row.supabaseId ?? null,
    name: row.name,
    identifier: row.identifier,
    identifierType: row.identifierType,
    role: row.role,
    stage: row.stage ?? null,
    grade: row.grade ?? null,
    linkCode: row.linkCode,
    createdAt: row.createdAt.toISOString(),
    banned: row.bannedAt !== null && row.bannedAt !== undefined,
    bannedAt: row.bannedAt ? row.bannedAt.toISOString() : null,
    banReason: row.banReason ?? null,
    avatarPreset: row.avatarPreset ?? null,
    avatarUrl: null,
    profileStyle: row.profileStyle ?? null,
    companionHat: row.companionHat ?? null,
    companionOutfit: row.companionOutfit ?? null,
    companionAccessory: row.companionAccessory ?? null,
    robotOutfit: row.robotOutfit ?? null,
    robotColor: row.robotColor ?? null,
    robotAnim: row.robotAnim ?? null,
    robotHat: row.robotHat ?? null,
    robotAccessory: row.robotAccessory ?? null,
    robotEffect: row.robotEffect ?? null
  };
}
var AVATAR_PRESET_IDS = ["owl", "fox", "panda", "lion", "cat", "rabbit", "penguin", "koala"];
async function avatarUrlFor(ctx, row) {
  if (!row.avatarBlobKey)
    return null;
  try {
    return await ctx.blobs.getUrl(row.avatarBlobKey);
  } catch {
    return null;
  }
}
async function toPublicUserWithAvatar(ctx, row) {
  const base = toPublicUser(row);
  base.avatarUrl = await avatarUrlFor(ctx, row);
  return base;
}
function imageSignatureMatches(bytes, mimeType) {
  if (mimeType === "image/jpeg")
    return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (mimeType === "image/png")
    return bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71;
  return bytes[0] === 82 && bytes[1] === 73 && bytes[2] === 70 && bytes[3] === 70 && bytes[8] === 87 && bytes[9] === 69 && bytes[10] === 66 && bytes[11] === 80;
}
function statsOf(rows) {
  const exams = rows.length;
  return {
    exams,
    questionsAnswered: rows.reduce((s, r) => s + r.total, 0),
    correctTotal: rows.reduce((s, r) => s + r.correct, 0),
    avgPct: exams ? Math.round(rows.reduce((s, r) => s + r.scorePct, 0) / exams * 10) / 10 : 0,
    bestPct: exams ? Math.max(...rows.map((r) => r.scorePct)) : 0
  };
}
var okResponse = object({ ok: literal(true) });
var supabaseStatusResponse = object({
  configured: literal(true),
  authOk: boolean2(),
  tablesOk: boolean2(),
  error: string2().nullable(),
  linked: boolean2(),
  supabaseId: string2().nullable()
});
function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
function randomHex(byteCount) {
  const a = new Uint8Array(byteCount);
  crypto.getRandomValues(a);
  return bytesToHex(a);
}
async function pbkdf2Hex(secret, salt) {
  const enc = new TextEncoder;
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: enc.encode(salt), iterations: 60000, hash: "SHA-256" }, key, 256);
  return bytesToHex(new Uint8Array(bits));
}
async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return bytesToHex(new Uint8Array(digest));
}
function normalizeIdentifier(raw) {
  const v = raw.trim();
  if (v.includes("@")) {
    const email = v.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 120)
      return null;
    return { identifier: email, type: "email" };
  }
  let digits = v.replace(/[\s()-]/g, "");
  if (digits.startsWith("+20"))
    digits = `0${digits.slice(3)}`;
  else if (digits.startsWith("0020"))
    digits = `0${digits.slice(4)}`;
  if (!/^01[0-9]{9}$/.test(digits))
    return null;
  return { identifier: digits, type: "phone" };
}
var COMMON_PASSWORDS = new Set([
  "00000000",
  "11111111",
  "22222222",
  "12345678",
  "123456789",
  "1234567890",
  "12341234",
  "87654321",
  "123123123",
  "11223344",
  "password",
  "password1",
  "passw0rd",
  "qwerty123",
  "qwertyui",
  "abc12345",
  "abcd1234",
  "iloveyou1",
  "0000000000",
  "1111111111"
]);
function passwordIsWeak(pw) {
  if (pw.length < 8)
    return true;
  if (!/\p{L}/u.test(pw))
    return true;
  if (!/[0-9]/.test(pw))
    return true;
  if (new Set(pw).size === 1)
    return true;
  if (COMMON_PASSWORDS.has(pw.toLowerCase()))
    return true;
  return false;
}
var OWNER_ADMIN_IDENTIFIER = "mahmoud74alahly@gmail.com";
async function requireAdmin(ctx, token) {
  const user = await userForToken(ctx, token);
  if (!user || user.role !== "admin")
    return null;
  return user;
}
async function userForToken(ctx, token) {
  if (!token)
    return null;
  const db = ctx.db();
  const rows = await db.select().from(sessions).where(eq(sessions.token, token)).limit(1);
  const session = rows[0];
  if (!session)
    return null;
  if (session.expiresAt.getTime() <= Date.now()) {
    await db.delete(sessions).where(eq(sessions.token, token));
    return null;
  }
  const userRows = await db.select().from(users).where(eq(users.id, session.userId)).limit(1);
  const user = userRows[0] ?? null;
  if (!user)
    return null;
  if (user.bannedAt)
    return null;
  if (user.identifier === OWNER_ADMIN_IDENTIFIER && user.role !== "admin") {
    await db.update(users).set({ role: "admin" }).where(eq(users.id, user.id));
    return { ...user, role: "admin" };
  }
  return user;
}
async function createSession(ctx, userId, remember) {
  const db = ctx.db();
  const token = `${randomHex(24)}.${randomHex(8)}`;
  const days = remember ? 30 : 1;
  await db.insert(sessions).values({
    token,
    userId,
    expiresAt: new Date(Date.now() + days * 24 * 60 * 60 * 1000)
  });
  return token;
}
function randomUuid() {
  if (typeof crypto.randomUUID === "function")
    return crypto.randomUUID();
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  b[6] = b[6] & 15 | 64;
  b[8] = b[8] & 63 | 128;
  const h = bytesToHex(b);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
async function withStableAccountId(ctx, user) {
  if (user.accountId)
    return user;
  const db = ctx.db();
  const accountId = randomUuid();
  await db.update(users).set({ accountId }).where(eq(users.id, user.id));
  return { ...user, accountId };
}
async function linkSupabaseAccount(ctx, user, supabaseUserId) {
  if (user.supabaseId)
    return user;
  const db = ctx.db();
  await db.update(users).set({ supabaseId: supabaseUserId }).where(eq(users.id, user.id));
  return { ...user, supabaseId: supabaseUserId };
}
async function syncSupabaseProfile(ctx, user) {
  if (!user.supabaseId || user.identifierType !== "email")
    return;
  try {
    await ctx.executePrivileged(PrivilegedContracts.supabaseSyncProfile, {
      supabaseUserId: user.supabaseId,
      email: user.identifier,
      fullName: user.name,
      role: user.role,
      stage: user.stage ?? null,
      grade: user.grade ?? null
    });
  } catch {}
}
async function issueLocalLoginCode(ctx, userId) {
  const db = ctx.db();
  await db.delete(loginCodes).where(eq(loginCodes.userId, userId));
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  const num = (bytes[0] << 24 | bytes[1] << 16 | bytes[2] << 8 | bytes[3]) >>> 0;
  const code = String(1e5 + num % 900000);
  await db.insert(loginCodes).values({
    userId,
    codeHash: await sha256Hex(`${userId}:login:${code}`),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000)
  });
  return code;
}
async function claimLegacyAttempts(ctx, userId) {
  const db = ctx.db();
  const legacy = await db.select({ id: attempts.id }).from(attempts).where(isNull(attempts.userId));
  const legacyGames = await db.select({ id: gameResults.id }).from(gameResults).where(isNull(gameResults.userId));
  if (legacy.length > 0) {
    await db.update(attempts).set({ userId }).where(isNull(attempts.userId));
  }
  if (legacyGames.length > 0) {
    await db.update(gameResults).set({ userId }).where(isNull(gameResults.userId));
  }
  const legacyUsage = await db.select().from(usageMinutes).where(isNull(usageMinutes.userId));
  for (const row of legacyUsage) {
    const own = await db.select().from(usageMinutes).where(and(eq(usageMinutes.userId, userId), eq(usageMinutes.localDate, row.localDate))).limit(1);
    if (own[0]) {
      await db.update(usageMinutes).set({ minutes: Math.min(1440, own[0].minutes + row.minutes), updatedAt: new Date }).where(eq(usageMinutes.id, own[0].id));
      await db.delete(usageMinutes).where(eq(usageMinutes.id, row.id));
    } else {
      await db.update(usageMinutes).set({ userId }).where(eq(usageMinutes.id, row.id));
    }
  }
  return legacy.length + legacyGames.length;
}
async function makeLinkCode(ctx) {
  const db = ctx.db();
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  for (let attempt = 0;attempt < 12; attempt++) {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    const code = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.linkCode, code)).limit(1);
    if (!existing[0])
      return code;
  }
  return randomHex(4).toUpperCase();
}
function authFail(error) {
  return {
    ok: false,
    error,
    token: null,
    user: null,
    claimed: 0,
    requiresVerification: false,
    verificationChannel: null,
    verificationCode: null,
    verificationBackupCode: null,
    verificationExpiresInMinutes: null,
    verificationRetryAfterSeconds: null
  };
}
function authSuccess(token, user, claimed) {
  return {
    ok: true,
    error: null,
    token,
    user: toPublicUser(user),
    claimed,
    requiresVerification: false,
    verificationChannel: null,
    verificationCode: null,
    verificationBackupCode: null,
    verificationExpiresInMinutes: null,
    verificationRetryAfterSeconds: null
  };
}
async function issueVerificationCode(ctx, user) {
  if (user.identifierType === "email") {
    try {
      const sb = await ctx.executePrivileged(PrivilegedContracts.supabaseSendOtp, {
        email: user.identifier
      });
      if (sb.ok) {
        const backupCode = await issueLocalLoginCode(ctx, user.id);
        return { channel: "supabase", code: null, backupCode, expiresInMinutes: 60, retryAfterSeconds: null };
      }
      const wait = /after (\d+) seconds/.exec(sb.error ?? "");
      if (wait) {
        const backupCode = await issueLocalLoginCode(ctx, user.id);
        return { channel: "supabase", code: null, backupCode, expiresInMinutes: 60, retryAfterSeconds: Number(wait[1]) };
      }
    } catch {}
  }
  const code = await issueLocalLoginCode(ctx, user.id);
  return { channel: "local", code, backupCode: null, expiresInMinutes: 10, retryAfterSeconds: null };
}
function authPending(user, v) {
  return {
    ok: true,
    error: null,
    token: null,
    user: toPublicUser(user),
    claimed: 0,
    requiresVerification: true,
    verificationChannel: v.channel,
    verificationCode: v.code,
    verificationBackupCode: v.backupCode,
    verificationExpiresInMinutes: v.expiresInMinutes,
    verificationRetryAfterSeconds: v.retryAfterSeconds
  };
}
var tokenField = string2().max(120).optional();
var GAME_TYPES = ["speed", "truefalse", "order", "match", "classify", "memory"];
var DAILY_BONUS_POINTS = 25;
var BOARD_GAME_TYPES = ["chess", "connect4", "tictactoe", "checkers", "othello", "gomoku", "mancala", "dots", "breakthrough", "ultimate", "quoridor", "snakes"];
var DIFF_WIN_POINTS = { easy: 2, normal: 4, hard: 10 };
var DIFF_DRAW_POINTS = { easy: 1, normal: 2, hard: 5 };
var STAGE_LOSS_POINTS = { prim: -1, prep: -2, sec: -5 };
var FLAT_DRAW_POINTS = 5;
function stageKeyOf(stage) {
  return stage === "prim" || stage === "prep" ? stage : "sec";
}
function diffMatchPoints(outcome, difficulty, stage) {
  if (outcome === "win")
    return DIFF_WIN_POINTS[difficulty];
  if (outcome === "draw")
    return DIFF_DRAW_POINTS[difficulty];
  return STAGE_LOSS_POINTS[stageKeyOf(stage)];
}
var STRANGER_WIN_POINTS = 10;
function onlineMatchPoints(outcome, stage, vsFriend) {
  if (vsFriend)
    return 0;
  if (outcome === "win")
    return STRANGER_WIN_POINTS;
  if (outcome === "draw")
    return FLAT_DRAW_POINTS;
  return STAGE_LOSS_POINTS[stageKeyOf(stage)];
}
function outcomeOf(winnerUserId, userId) {
  return winnerUserId === null ? "draw" : winnerUserId === userId ? "win" : "loss";
}
function dailyGameForDate(localDate) {
  let sum = 0;
  for (let i = 0;i < localDate.length; i++)
    sum += localDate.charCodeAt(i) * (i + 1);
  return GAME_TYPES[sum % GAME_TYPES.length];
}
function shiftLocalDate(d, delta) {
  const dt = new Date(`${d}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + delta);
  return dt.toISOString().slice(0, 10);
}
var gameResultSummarySchema = object({
  id: number2(),
  gameType: _enum([...GAME_TYPES, ...BOARD_GAME_TYPES, "duel", "wordrace", "focus", "community", "admin", "quest", "rewardbox", "tournament", "friend", "sudoku", "g2048", "minesweeper", "season", "contest", "teambattle", "mental", "dictation", "blocks", "studyroom", "speedread", "wordbuild", "chesspuzzle", "multirace", "cyber", "rhetoric", "projectile", "magnet", "bridge", "photosynthesis", "fractions", "starmap", "poetry", "volcano", "soundwaves", "energycity", "celljourney", "weathersim", "calligraphy", "primes", "genetics", "fossils", "oceandepths", "pendulum", "greenhouse", "mapscoords", "population", "friction", "egypttrain", "tides", "hamza", "airpressure", "traffic", "rockcycle", "immune", "probability", "logicgates", "earthlayers", "forensic", "hieroglyphs", "internet", "naturalselection", "osmosis", "beecolony", "cryptography", "desalination", "soil", "voting", "budget", "homedesign", "stockmarket", "podcast", "restaurant", "perfume", "shortfilm", "football", "musicstudio", "gamemaker", "emergency", "photography", "fashion", "reserve", "mars", "pyramid", "island", "epidemic", "dubbing", "racecar", "fantasyworld", "cairometro", "restoration", "atc", "robotrace", "redsea", "amusement", "antarctic", "animationstudio", "suez", "dam", "weatherballoon", "glassblowing", "fishfarm", "hotairballoon", "languages"]),
  subject: string2(),
  grade: string2(),
  points: number2(),
  correct: number2(),
  total: number2(),
  dailyBonus: boolean2(),
  localDate: string2(),
  createdAt: string2()
});
function toGameSummary(row) {
  return {
    id: row.id,
    gameType: row.gameType,
    subject: row.subject,
    grade: row.grade,
    points: row.points,
    correct: row.correct,
    total: row.total,
    dailyBonus: row.dailyBonus === 1,
    localDate: row.localDate,
    createdAt: row.createdAt.toISOString()
  };
}
var boardEntrySchema = object({
  rank: number2(),
  name: string2(),
  avatarPreset: string2().nullable(),
  avatarUrl: string2().nullable(),
  profileStyle: string2().nullable(),
  rankTier: _enum(["bronze", "silver", "gold", "diamond", "super", "legendary", "global"]),
  isAdmin: boolean2(),
  points: number2(),
  gamesPlayed: number2(),
  successPct: number2().nullable(),
  exams: number2(),
  questionsAnswered: number2(),
  usageMinutes: number2(),
  isMe: boolean2()
});
var gameStatsSchema = object({
  totalPoints: number2(),
  gamesPlayed: number2(),
  streakDays: number2(),
  longestStreak: number2(),
  playedToday: boolean2(),
  dailyGame: _enum(GAME_TYPES),
  dailyDone: boolean2(),
  dailyBonusPoints: number2(),
  dailyExtraAvailable: number2(),
  levelOverride: number2().nullable(),
  badges: array(string2()),
  recent: array(gameResultSummarySchema)
});
function computeGameStats(rows, today, dailyExtraAvailable = 0) {
  const totalPoints = rows.reduce((s, r) => s + r.points, 0);
  const dates = new Set(rows.map((r) => r.localDate));
  let longestStreak = 0;
  for (const d of dates) {
    if (!dates.has(shiftLocalDate(d, -1))) {
      let len = 0;
      let cur = d;
      while (dates.has(cur)) {
        len++;
        cur = shiftLocalDate(cur, 1);
      }
      longestStreak = Math.max(longestStreak, len);
    }
  }
  let streakDays = 0;
  let cursor = dates.has(today) ? today : shiftLocalDate(today, -1);
  while (dates.has(cursor)) {
    streakDays++;
    cursor = shiftLocalDate(cursor, -1);
  }
  const typeSet = new Set(rows.map((r) => r.gameType));
  const dailyCount = rows.filter((r) => r.dailyBonus === 1).length;
  const badges = [];
  if (rows.length >= 1)
    badges.push("first");
  if (totalPoints >= 100)
    badges.push("points100");
  if (totalPoints >= 500)
    badges.push("points500");
  if (totalPoints >= 2000)
    badges.push("points2000");
  if (longestStreak >= 3)
    badges.push("streak3");
  if (longestStreak >= 7)
    badges.push("streak7");
  if (rows.some((r) => r.gameType === "speed" && r.correct >= 8))
    badges.push("speedstar");
  if (["order", "match", "classify"].every((g) => typeSet.has(g)))
    badges.push("dragstar");
  if (rows.some((r) => r.total >= 5 && r.correct === r.total))
    badges.push("perfect");
  if (GAME_TYPES.every((g) => typeSet.has(g)))
    badges.push("explorer");
  if (dailyCount >= 3)
    badges.push("daily3");
  const dailyGame = dailyGameForDate(today);
  return {
    totalPoints,
    gamesPlayed: rows.length,
    streakDays,
    longestStreak,
    playedToday: dates.has(today),
    dailyGame,
    dailyDone: rows.some((r) => r.localDate === today && r.dailyBonus === 1),
    dailyBonusPoints: DAILY_BONUS_POINTS,
    dailyExtraAvailable,
    levelOverride: null,
    badges,
    recent: rows.slice(0, 8).map(toGameSummary)
  };
}
var LEVEL_THRESHOLDS = (() => {
  const arr = [0, 150, 400, 800, 1400, 2200, 3500, 5500, 8000, 12000];
  for (let lvl = 11;lvl <= 100; lvl++) {
    const k = lvl - 10;
    arr.push(12000 + 4000 * k + 125 * k * (k - 1));
  }
  return arr;
})();
function levelOfPoints(points) {
  let idx = 0;
  for (let i = 0;i < LEVEL_THRESHOLDS.length; i++) {
    if (points >= LEVEL_THRESHOLDS[i])
      idx = i;
  }
  return idx + 1;
}
function effectiveLevel(levelOverride, points) {
  if (levelOverride != null && Number.isFinite(levelOverride)) {
    return Math.min(100, Math.max(1, Math.trunc(levelOverride)));
  }
  return levelOfPoints(points);
}
async function totalGamePoints(ctx, userId) {
  const db = ctx.db();
  const rows = await db.select({ points: gameResults.points }).from(gameResults).where(eq(gameResults.userId, userId));
  return rows.reduce((s, r) => s + r.points, 0);
}
async function insertMatchPointsRow(ctx, user, opts) {
  const db = ctx.db();
  if (opts.ref !== null) {
    const existing = await db.select({ points: gameResults.points }).from(gameResults).where(and(eq(gameResults.userId, user.id), eq(gameResults.ref, opts.ref))).limit(1);
    if (existing[0])
      return existing[0].points;
  }
  await db.insert(gameResults).values({
    userId: user.id,
    gameType: opts.gameType,
    bankId: opts.bankId,
    stage: opts.stage,
    grade: opts.grade,
    subject: opts.subject,
    points: opts.points,
    correct: opts.outcome === "win" ? 1 : 0,
    total: 1,
    durationSec: opts.durationSec,
    localDate: opts.localDate,
    dailyBonus: 0,
    ref: opts.ref
  });
  if (user.supabaseId && opts.gameType !== "studyroom") {
    try {
      await ctx.executePrivileged(PrivilegedContracts.supabaseSyncGameResult, {
        supabaseUserId: user.supabaseId,
        game: opts.gameType,
        points: opts.points
      });
    } catch {}
  }
  return opts.points;
}
async function matchPointsFor(ctx, userId, ref) {
  const db = ctx.db();
  const rows = await db.select({ points: gameResults.points }).from(gameResults).where(and(eq(gameResults.userId, userId), eq(gameResults.ref, ref))).limit(1);
  return rows[0]?.points ?? null;
}
async function userRowById(ctx, userId) {
  const db = ctx.db();
  const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  return rows[0] ?? null;
}
var LEAGUE_EXAM_POINT_PER_CORRECT = 2;
function leagueWeekStart(today) {
  const dow = new Date(`${today}T00:00:00Z`).getUTCDay();
  return shiftLocalDate(today, -((dow + 6) % 7));
}
async function leagueStandings(ctx, start, end) {
  const db = ctx.db();
  const agg = new Map;
  const bump = (userId) => {
    if (userId === null)
      return null;
    const cur = agg.get(userId) ?? { userId, points: 0, gamePoints: 0, examPoints: 0 };
    agg.set(userId, cur);
    return cur;
  };
  const gameRows = await db.select({ userId: gameResults.userId, points: gameResults.points, localDate: gameResults.localDate }).from(gameResults);
  for (const r of gameRows) {
    if (r.localDate < start || r.localDate > end)
      continue;
    const cur = bump(r.userId);
    if (cur) {
      cur.gamePoints += r.points;
      cur.points += r.points;
    }
  }
  const attemptRows = await db.select({ userId: attempts.userId, correct: attempts.correct, createdAt: attempts.createdAt }).from(attempts);
  for (const r of attemptRows) {
    const day = r.createdAt.toISOString().slice(0, 10);
    if (day < start || day > end)
      continue;
    const cur = bump(r.userId);
    if (cur) {
      const pts = r.correct * LEAGUE_EXAM_POINT_PER_CORRECT;
      cur.examPoints += pts;
      cur.points += pts;
    }
  }
  return [...agg.values()].filter((e) => e.points > 0).sort((a, b) => b.points - a.points || b.gamePoints - a.gamePoints || a.userId - b.userId);
}
var leagueEntrySchema = object({
  rank: number2(),
  name: string2(),
  avatarPreset: string2().nullable(),
  avatarUrl: string2().nullable(),
  profileStyle: string2().nullable(),
  rankTier: _enum(["bronze", "silver", "gold", "diamond", "super", "legendary", "global"]),
  isAdmin: boolean2(),
  points: number2(),
  gamePoints: number2(),
  examPoints: number2(),
  isMe: boolean2()
});
var RANK_TIERS = [
  { tier: "bronze", at: 0 },
  { tier: "silver", at: 300 },
  { tier: "gold", at: 1000 },
  { tier: "diamond", at: 3000 },
  { tier: "global", at: 6000 },
  { tier: "legendary", at: 12000 },
  { tier: "super", at: 25000 }
];
function rankTierOf(points) {
  let tier = "bronze";
  for (const t of RANK_TIERS)
    if (points >= t.at)
      tier = t.tier;
  return tier;
}
function effectiveRankTier(rankOverride, points) {
  return rankOverride ?? rankTierOf(points);
}
function rankNextAt(points) {
  for (const t of RANK_TIERS)
    if (points < t.at)
      return t.at;
  return null;
}
var rankInfoSchema = object({
  tier: _enum(["bronze", "silver", "gold", "diamond", "super", "legendary", "global"]),
  points: number2(),
  gamePoints: number2(),
  examPoints: number2(),
  nextAt: number2().nullable(),
  granted: boolean2(),
  levelOverride: number2().nullable(),
  rankOverride: _enum(["bronze", "silver", "gold", "diamond", "super", "legendary", "global"]).nullable()
});
async function rankInfoFor(ctx, userId) {
  const db = ctx.db();
  const gamePoints = await totalGamePoints(ctx, userId);
  const attemptRows = await db.select({ correct: attempts.correct }).from(attempts).where(eq(attempts.userId, userId));
  const examPoints = attemptRows.reduce((s, r) => s + r.correct, 0) * LEAGUE_EXAM_POINT_PER_CORRECT;
  const points = gamePoints + examPoints;
  const user = await userRowById(ctx, userId);
  const rankOverride = user?.rankOverride ?? null;
  return {
    tier: effectiveRankTier(rankOverride, points),
    points,
    gamePoints,
    examPoints,
    nextAt: rankOverride !== null ? null : rankNextAt(points),
    granted: rankOverride !== null,
    levelOverride: user?.levelOverride ?? null,
    rankOverride
  };
}
var BEST_ANSWER_POINTS = 15;
var communityQuestionSchema = object({
  id: number2(),
  title: string2(),
  body: string2(),
  bankId: string2(),
  stage: string2(),
  grade: string2(),
  subject: string2(),
  authorName: string2(),
  authorIsAdmin: boolean2(),
  authorAvatarPreset: string2().nullable(),
  authorRankTier: _enum(["bronze", "silver", "gold", "diamond", "super", "legendary", "global"]),
  mine: boolean2(),
  answersCount: number2(),
  hasBest: boolean2(),
  createdAt: string2()
});
var communityAnswerSchema = object({
  id: number2(),
  body: string2(),
  authorName: string2(),
  authorIsAdmin: boolean2(),
  authorAvatarPreset: string2().nullable(),
  authorRankTier: _enum(["bronze", "silver", "gold", "diamond", "super", "legendary", "global"]),
  isBest: boolean2(),
  mine: boolean2(),
  createdAt: string2()
});
async function allTimeRankPoints(ctx) {
  const db = ctx.db();
  const map = new Map;
  const gameRows = await db.select({ userId: gameResults.userId, points: gameResults.points }).from(gameResults);
  for (const r of gameRows) {
    if (r.userId === null)
      continue;
    map.set(r.userId, (map.get(r.userId) ?? 0) + r.points);
  }
  const attemptRows = await db.select({ userId: attempts.userId, correct: attempts.correct }).from(attempts);
  for (const r of attemptRows) {
    if (r.userId === null)
      continue;
    map.set(r.userId, (map.get(r.userId) ?? 0) + r.correct * LEAGUE_EXAM_POINT_PER_CORRECT);
  }
  return map;
}
async function allTimeRankTiers(ctx) {
  const db = ctx.db();
  const points = await allTimeRankPoints(ctx);
  const userRows = await db.select({ id: users.id, rankOverride: users.rankOverride }).from(users);
  const map = new Map;
  for (const u of userRows)
    map.set(u.id, effectiveRankTier(u.rankOverride, points.get(u.id) ?? 0));
  return map;
}
var FLASHCARD_DECK_SIZE = 12;
var PLACEMENT_QUESTION_COUNT = 8;
var FOCUS_SESSION_MINUTES = 25;
var FOCUS_SESSION_POINTS = 10;
var FOCUS_MAX_REWARDED_PER_DAY = 4;
var DAILY_EXTRA_MAX_PER_DAY = 3;
var POINTS_BOOST_MAX_PER_DAY = 3;
var STREAK_SHIELD_MAX_HELD = 2;
function placementLevelFor(scorePct) {
  if (scorePct >= 85)
    return "advanced";
  if (scorePct >= 65)
    return "good";
  if (scorePct >= 40)
    return "foundation";
  return "beginner";
}
var STORE_ITEMS = [
  { id: "daily_extra", cost: 50, kind: "consumable" },
  { id: "points_boost", cost: 120, kind: "consumable" },
  { id: "streak_shield", cost: 150, kind: "consumable" },
  { id: "style_ocean", cost: 200, kind: "style" },
  { id: "style_forest", cost: 350, kind: "style" },
  { id: "style_sunset", cost: 500, kind: "style" },
  { id: "style_royal", cost: 800, kind: "style" },
  { id: "style_sky", cost: 250, kind: "style" },
  { id: "style_lavender", cost: 300, kind: "style" },
  { id: "style_rose", cost: 400, kind: "style" },
  { id: "style_emerald", cost: 550, kind: "style" },
  { id: "style_crimson", cost: 450, kind: "style" },
  { id: "style_coffee", cost: 300, kind: "style" },
  { id: "style_midnight", cost: 700, kind: "style" },
  { id: "comp_hat_cap", cost: 100, kind: "companion" },
  { id: "comp_hat_grad", cost: 250, kind: "companion" },
  { id: "comp_hat_crown", cost: 400, kind: "companion" },
  { id: "comp_outfit_sport", cost: 150, kind: "companion" },
  { id: "comp_outfit_hero", cost: 300, kind: "companion" },
  { id: "comp_outfit_royal", cost: 600, kind: "companion" },
  { id: "comp_acc_glasses", cost: 120, kind: "companion" },
  { id: "comp_acc_scarf", cost: 180, kind: "companion" },
  { id: "comp_acc_medal", cost: 350, kind: "companion" },
  { id: "robot_outfit_tux", cost: 500, kind: "robot" },
  { id: "robot_outfit_pharaoh", cost: 700, kind: "robot" },
  { id: "robot_outfit_knight", cost: 850, kind: "robot" },
  { id: "robot_outfit_royal", cost: 1000, kind: "robot" },
  { id: "robot_outfit_astronaut", cost: 900, kind: "robot" },
  { id: "robot_outfit_superhero", cost: 800, kind: "robot" },
  { id: "robot_outfit_scientist", cost: 650, kind: "robot" },
  { id: "robot_outfit_pirate", cost: 750, kind: "robot" },
  { id: "robot_outfit_doctor", cost: 600, kind: "robot" },
  { id: "robot_outfit_firefighter", cost: 800, kind: "robot" },
  { id: "robot_outfit_footballer", cost: 550, kind: "robot" },
  { id: "robot_outfit_ninja", cost: 950, kind: "robot" },
  { id: "robot_color_emerald", cost: 150, kind: "robot" },
  { id: "robot_color_violet", cost: 200, kind: "robot" },
  { id: "robot_color_gold", cost: 250, kind: "robot" },
  { id: "robot_color_rose", cost: 300, kind: "robot" },
  { id: "robot_color_ruby", cost: 180, kind: "robot" },
  { id: "robot_color_ice", cost: 160, kind: "robot" },
  { id: "robot_color_sunset", cost: 220, kind: "robot" },
  { id: "robot_color_lime", cost: 190, kind: "robot" },
  { id: "robot_color_silver", cost: 260, kind: "robot" },
  { id: "robot_color_rainbow", cost: 400, kind: "robot" },
  { id: "robot_color_mint", cost: 140, kind: "robot" },
  { id: "robot_color_ocean", cost: 170, kind: "robot" },
  { id: "robot_color_bronze", cost: 320, kind: "robot" },
  { id: "robot_color_galaxy", cost: 450, kind: "robot" },
  { id: "robot_anim_dance", cost: 200, kind: "robot" },
  { id: "robot_anim_spin", cost: 250, kind: "robot" },
  { id: "robot_anim_rocket", cost: 300, kind: "robot" },
  { id: "robot_anim_wave", cost: 350, kind: "robot" },
  { id: "robot_anim_moonwalk", cost: 320, kind: "robot" },
  { id: "robot_anim_twist", cost: 280, kind: "robot" },
  { id: "robot_anim_breakdance", cost: 450, kind: "robot" },
  { id: "robot_anim_pulse", cost: 150, kind: "robot" },
  { id: "robot_anim_pendulum", cost: 170, kind: "robot" },
  { id: "robot_anim_hop", cost: 230, kind: "robot" },
  { id: "robot_anim_meditate", cost: 270, kind: "robot" },
  { id: "robot_anim_dizzy", cost: 220, kind: "robot" },
  { id: "robot_anim_sneak", cost: 280, kind: "robot" },
  { id: "robot_anim_flip", cost: 420, kind: "robot" },
  { id: "robot_hat_party", cost: 90, kind: "robot" },
  { id: "robot_hat_cap", cost: 110, kind: "robot" },
  { id: "robot_hat_grad", cost: 200, kind: "robot" },
  { id: "robot_hat_wizard", cost: 260, kind: "robot" },
  { id: "robot_hat_crown", cost: 380, kind: "robot" },
  { id: "robot_hat_flower", cost: 140, kind: "robot" },
  { id: "robot_hat_chef", cost: 170, kind: "robot" },
  { id: "robot_hat_halo", cost: 300, kind: "robot" },
  { id: "robot_hat_cat", cost: 210, kind: "robot" },
  { id: "robot_hat_bear", cost: 180, kind: "robot" },
  { id: "robot_hat_sunhat", cost: 150, kind: "robot" },
  { id: "robot_hat_police", cost: 230, kind: "robot" },
  { id: "robot_hat_beanie", cost: 130, kind: "robot" },
  { id: "robot_hat_antenna", cost: 270, kind: "robot" },
  { id: "robot_hat_tophat", cost: 290, kind: "robot" },
  { id: "robot_acc_sunglasses", cost: 120, kind: "robot" },
  { id: "robot_acc_starglasses", cost: 160, kind: "robot" },
  { id: "robot_acc_headphones", cost: 190, kind: "robot" },
  { id: "robot_acc_bowtie", cost: 100, kind: "robot" },
  { id: "robot_acc_scarf", cost: 150, kind: "robot" },
  { id: "robot_acc_medal", cost: 240, kind: "robot" },
  { id: "robot_acc_mustache", cost: 130, kind: "robot" },
  { id: "robot_acc_heartglasses", cost: 170, kind: "robot" },
  { id: "robot_acc_eyepatch", cost: 140, kind: "robot" },
  { id: "robot_acc_chain", cost: 260, kind: "robot" },
  { id: "robot_acc_flowerpin", cost: 110, kind: "robot" },
  { id: "robot_acc_bow", cost: 120, kind: "robot" },
  { id: "robot_acc_heromask", cost: 200, kind: "robot" },
  { id: "robot_fx_sparkles", cost: 150, kind: "robot" },
  { id: "robot_fx_hearts", cost: 180, kind: "robot" },
  { id: "robot_fx_bubbles", cost: 160, kind: "robot" },
  { id: "robot_fx_confetti", cost: 220, kind: "robot" },
  { id: "robot_fx_aura", cost: 350, kind: "robot" },
  { id: "robot_fx_music", cost: 200, kind: "robot" },
  { id: "robot_fx_snow", cost: 190, kind: "robot" },
  { id: "robot_fx_leaves", cost: 170, kind: "robot" },
  { id: "robot_fx_fireflies", cost: 210, kind: "robot" },
  { id: "robot_fx_petals", cost: 190, kind: "robot" },
  { id: "robot_fx_sparks", cost: 240, kind: "robot" }
];
var COMPANION_ITEMS = [
  { id: "comp_hat_cap", slot: "hat", freeLevel: 3 },
  { id: "comp_hat_grad", slot: "hat", freeLevel: 8 },
  { id: "comp_hat_crown", slot: "hat", freeLevel: null },
  { id: "comp_outfit_sport", slot: "outfit", freeLevel: 5 },
  { id: "comp_outfit_hero", slot: "outfit", freeLevel: null },
  { id: "comp_outfit_royal", slot: "outfit", freeLevel: 15 },
  { id: "comp_acc_glasses", slot: "accessory", freeLevel: 4 },
  { id: "comp_acc_scarf", slot: "accessory", freeLevel: null },
  { id: "comp_acc_medal", slot: "accessory", freeLevel: 10 }
];
var ROBOT_ITEMS = [
  { id: "robot_outfit_tux", slot: "outfit", freeLevel: 8 },
  { id: "robot_outfit_pharaoh", slot: "outfit", freeLevel: 12 },
  { id: "robot_outfit_knight", slot: "outfit", freeLevel: 20 },
  { id: "robot_outfit_royal", slot: "outfit", freeLevel: null },
  { id: "robot_outfit_astronaut", slot: "outfit", freeLevel: 16 },
  { id: "robot_outfit_superhero", slot: "outfit", freeLevel: 14 },
  { id: "robot_outfit_scientist", slot: "outfit", freeLevel: 10 },
  { id: "robot_outfit_pirate", slot: "outfit", freeLevel: null },
  { id: "robot_outfit_doctor", slot: "outfit", freeLevel: 9 },
  { id: "robot_outfit_firefighter", slot: "outfit", freeLevel: 15 },
  { id: "robot_outfit_footballer", slot: "outfit", freeLevel: 6 },
  { id: "robot_outfit_ninja", slot: "outfit", freeLevel: null },
  { id: "robot_color_emerald", slot: "color", freeLevel: 4 },
  { id: "robot_color_violet", slot: "color", freeLevel: 7 },
  { id: "robot_color_gold", slot: "color", freeLevel: 11 },
  { id: "robot_color_rose", slot: "color", freeLevel: null },
  { id: "robot_color_ruby", slot: "color", freeLevel: 6 },
  { id: "robot_color_ice", slot: "color", freeLevel: 3 },
  { id: "robot_color_sunset", slot: "color", freeLevel: 9 },
  { id: "robot_color_lime", slot: "color", freeLevel: null },
  { id: "robot_color_silver", slot: "color", freeLevel: 15 },
  { id: "robot_color_rainbow", slot: "color", freeLevel: null },
  { id: "robot_color_mint", slot: "color", freeLevel: 2 },
  { id: "robot_color_ocean", slot: "color", freeLevel: 5 },
  { id: "robot_color_bronze", slot: "color", freeLevel: null },
  { id: "robot_color_galaxy", slot: "color", freeLevel: null },
  { id: "robot_anim_dance", slot: "anim", freeLevel: 5 },
  { id: "robot_anim_spin", slot: "anim", freeLevel: 9 },
  { id: "robot_anim_rocket", slot: "anim", freeLevel: 13 },
  { id: "robot_anim_wave", slot: "anim", freeLevel: null },
  { id: "robot_anim_moonwalk", slot: "anim", freeLevel: 17 },
  { id: "robot_anim_twist", slot: "anim", freeLevel: 12 },
  { id: "robot_anim_breakdance", slot: "anim", freeLevel: null },
  { id: "robot_anim_pulse", slot: "anim", freeLevel: 4 },
  { id: "robot_anim_pendulum", slot: "anim", freeLevel: 6 },
  { id: "robot_anim_hop", slot: "anim", freeLevel: 8 },
  { id: "robot_anim_meditate", slot: "anim", freeLevel: 18 },
  { id: "robot_anim_dizzy", slot: "anim", freeLevel: 9 },
  { id: "robot_anim_sneak", slot: "anim", freeLevel: 12 },
  { id: "robot_anim_flip", slot: "anim", freeLevel: null },
  { id: "robot_hat_party", slot: "hat", freeLevel: 2 },
  { id: "robot_hat_cap", slot: "hat", freeLevel: 3 },
  { id: "robot_hat_grad", slot: "hat", freeLevel: 7 },
  { id: "robot_hat_wizard", slot: "hat", freeLevel: 11 },
  { id: "robot_hat_crown", slot: "hat", freeLevel: null },
  { id: "robot_hat_flower", slot: "hat", freeLevel: 5 },
  { id: "robot_hat_chef", slot: "hat", freeLevel: null },
  { id: "robot_hat_halo", slot: "hat", freeLevel: 14 },
  { id: "robot_hat_cat", slot: "hat", freeLevel: 9 },
  { id: "robot_hat_bear", slot: "hat", freeLevel: 6 },
  { id: "robot_hat_sunhat", slot: "hat", freeLevel: 4 },
  { id: "robot_hat_police", slot: "hat", freeLevel: 10 },
  { id: "robot_hat_beanie", slot: "hat", freeLevel: 3 },
  { id: "robot_hat_antenna", slot: "hat", freeLevel: null },
  { id: "robot_hat_tophat", slot: "hat", freeLevel: 13 },
  { id: "robot_acc_sunglasses", slot: "accessory", freeLevel: 4 },
  { id: "robot_acc_starglasses", slot: "accessory", freeLevel: 8 },
  { id: "robot_acc_headphones", slot: "accessory", freeLevel: 10 },
  { id: "robot_acc_bowtie", slot: "accessory", freeLevel: 3 },
  { id: "robot_acc_scarf", slot: "accessory", freeLevel: null },
  { id: "robot_acc_medal", slot: "accessory", freeLevel: 13 },
  { id: "robot_acc_mustache", slot: "accessory", freeLevel: 6 },
  { id: "robot_acc_heartglasses", slot: "accessory", freeLevel: 7 },
  { id: "robot_acc_eyepatch", slot: "accessory", freeLevel: 5 },
  { id: "robot_acc_chain", slot: "accessory", freeLevel: 12 },
  { id: "robot_acc_flowerpin", slot: "accessory", freeLevel: 2 },
  { id: "robot_acc_bow", slot: "accessory", freeLevel: 4 },
  { id: "robot_acc_heromask", slot: "accessory", freeLevel: null },
  { id: "robot_fx_sparkles", slot: "effect", freeLevel: 5 },
  { id: "robot_fx_hearts", slot: "effect", freeLevel: 8 },
  { id: "robot_fx_bubbles", slot: "effect", freeLevel: 6 },
  { id: "robot_fx_confetti", slot: "effect", freeLevel: 12 },
  { id: "robot_fx_aura", slot: "effect", freeLevel: null },
  { id: "robot_fx_music", slot: "effect", freeLevel: 10 },
  { id: "robot_fx_snow", slot: "effect", freeLevel: null },
  { id: "robot_fx_leaves", slot: "effect", freeLevel: 7 },
  { id: "robot_fx_fireflies", slot: "effect", freeLevel: 9 },
  { id: "robot_fx_petals", slot: "effect", freeLevel: null },
  { id: "robot_fx_sparks", slot: "effect", freeLevel: 11 }
];
var storeStateSchema = object({
  balance: number2(),
  totalEarned: number2(),
  totalSpent: number2(),
  items: array(object({
    id: string2(),
    cost: number2(),
    kind: _enum(["consumable", "style", "companion", "robot"]),
    owned: boolean2(),
    extrasToday: number2()
  })),
  profileStyle: string2().nullable()
});
async function storeStateFor(ctx, user, today) {
  const db = ctx.db();
  const totalEarned = await totalGamePoints(ctx, user.id);
  const purchases = await db.select().from(storePurchases).where(eq(storePurchases.userId, user.id));
  const totalSpent = purchases.reduce((s, p) => s + p.cost, 0);
  const ownedStyles = new Set(purchases.filter((p) => p.itemId.startsWith("style_")).map((p) => p.itemId));
  const ownedCompanion = new Set(purchases.filter((p) => p.itemId.startsWith("comp_")).map((p) => p.itemId));
  const ownedRobot = new Set(purchases.filter((p) => p.itemId.startsWith("robot_")).map((p) => p.itemId));
  const extrasToday = purchases.filter((p) => p.itemId === "daily_extra" && p.localDate === today && p.used === 0).length;
  const boostsToday = purchases.filter((p) => p.itemId === "points_boost" && p.localDate === today && p.used === 0).length;
  const shieldsHeld = purchases.filter((p) => p.itemId === "streak_shield" && p.used === 0).length;
  const adminUnlock = user.role === "admin";
  return {
    balance: totalEarned - totalSpent,
    totalEarned,
    totalSpent,
    items: STORE_ITEMS.map((item) => ({
      id: item.id,
      cost: item.cost,
      kind: item.kind,
      owned: item.kind === "style" ? adminUnlock || ownedStyles.has(item.id) : item.kind === "companion" ? adminUnlock || ownedCompanion.has(item.id) : item.kind === "robot" ? adminUnlock || ownedRobot.has(item.id) : false,
      extrasToday: item.id === "daily_extra" ? extrasToday : item.id === "points_boost" ? boostsToday : item.id === "streak_shield" ? shieldsHeld : 0
    })),
    profileStyle: user.profileStyle ?? null
  };
}
var CERT_KINDS = [
  "level5",
  "level10",
  "level20",
  "level50",
  "scholar90",
  "scholar95",
  "marathon10",
  "marathon50",
  "answered1000",
  "perfect",
  "perfect5",
  "subjects6",
  "games100",
  "streak7",
  "streak30",
  "allgames",
  "dailychamp",
  "duelchamp",
  "duelking",
  "duelveteran",
  "usage20h",
  "weekchamp",
  "tourneychamp"
];
var CERT_VERIFY_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function certChecksum(serial) {
  let h = 2166136261;
  const s = `emtehanak-cert:${serial}`;
  for (let i = 0;i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function certVerifyCode(serial) {
  let h = certChecksum(serial);
  let out = "";
  for (let i = 0;i < 6; i++) {
    out += CERT_VERIFY_ALPHABET[h % CERT_VERIFY_ALPHABET.length];
    h = Math.floor(h / CERT_VERIFY_ALPHABET.length) ^ h << 7 >>> 0;
    h = h >>> 0;
  }
  return out;
}
function parseCertSerial(raw) {
  const m = raw.trim().toUpperCase().replace(/[\s_]+/g, "-").match(/^EMT-(\d+)-(\d+)$/);
  if (!m)
    return null;
  const userId = Number(m[1]);
  const rowId = Number(m[2]);
  if (!Number.isSafeInteger(userId) || !Number.isSafeInteger(rowId) || userId <= 0 || rowId <= 0)
    return null;
  return { userId, rowId, serial: `EMT-${userId}-${rowId}` };
}
async function certificateStates(ctx, userId) {
  const db = ctx.db();
  const points = await totalGamePoints(ctx, userId);
  const certUser = await userRowById(ctx, userId);
  const level = effectiveLevel(certUser?.levelOverride, points);
  const attemptRows = await db.select().from(attempts).where(eq(attempts.userId, userId));
  const answered = attemptRows.reduce((s, r) => s + r.total, 0);
  const correct = attemptRows.reduce((s, r) => s + r.correct, 0);
  const successPct = answered > 0 ? Math.round(correct / answered * 1000) / 10 : null;
  const perfectCount = attemptRows.filter((r) => r.total >= 10 && r.correct === r.total).length;
  const subjectCount = new Set(attemptRows.map((r) => r.subject)).size;
  const duelWins = await db.select({ id: duels.id }).from(duels).where(and(eq(duels.status, "finished"), eq(duels.winnerUserId, userId)));
  const duelsPlayed = await db.select({ id: duels.id }).from(duels).where(and(eq(duels.status, "finished"), or(eq(duels.hostUserId, userId), eq(duels.guestUserId, userId))));
  const gameRows = await db.select().from(gameResults).where(eq(gameResults.userId, userId));
  const gameDates = new Set(gameRows.map((r) => r.localDate));
  let longestStreak = 0;
  for (const d of gameDates) {
    if (!gameDates.has(shiftLocalDate(d, -1))) {
      let len = 0;
      let cur = d;
      while (gameDates.has(cur)) {
        len++;
        cur = shiftLocalDate(cur, 1);
      }
      longestStreak = Math.max(longestStreak, len);
    }
  }
  const gameTypesPlayed = new Set(gameRows.filter((r) => GAME_TYPES.includes(r.gameType)).map((r) => r.gameType)).size;
  const dailyDoneCount = gameRows.filter((r) => r.dailyBonus === 1).length;
  const usageRows = await db.select({ minutes: usageMinutes.minutes }).from(usageMinutes).where(eq(usageMinutes.userId, userId));
  const usageMinutesTotal = usageRows.reduce((s, r) => s + r.minutes, 0);
  const serverToday = new Date().toISOString().slice(0, 10);
  const thisMonday = leagueWeekStart(serverToday);
  const prevStandings = await leagueStandings(ctx, shiftLocalDate(thisMonday, -7), shiftLocalDate(thisMonday, -1));
  const myPrevRankIdx = prevStandings.findIndex((e) => e.userId === userId);
  const myPrevRank = myPrevRankIdx >= 0 ? myPrevRankIdx + 1 : null;
  const tourneyChampRows = await db.select({ id: tournamentEntries.id }).from(tournamentEntries).where(and(eq(tournamentEntries.userId, userId), eq(tournamentEntries.champion, 1)));
  const tourneyChampCount = tourneyChampRows.length;
  return [
    { kind: "level5", earned: level >= 5, progress: Math.min(level, 5), target: 5, metric: level },
    { kind: "level10", earned: level >= 10, progress: Math.min(level, 10), target: 10, metric: level },
    { kind: "level20", earned: level >= 20, progress: Math.min(level, 20), target: 20, metric: level },
    { kind: "level50", earned: level >= 50, progress: Math.min(level, 50), target: 50, metric: level },
    {
      kind: "scholar90",
      earned: answered >= 100 && successPct !== null && successPct >= 90,
      progress: Math.min(answered, 100),
      target: 100,
      metric: successPct
    },
    {
      kind: "scholar95",
      earned: answered >= 300 && successPct !== null && successPct >= 95,
      progress: Math.min(answered, 300),
      target: 300,
      metric: successPct
    },
    { kind: "marathon10", earned: attemptRows.length >= 10, progress: Math.min(attemptRows.length, 10), target: 10, metric: attemptRows.length },
    { kind: "marathon50", earned: attemptRows.length >= 50, progress: Math.min(attemptRows.length, 50), target: 50, metric: attemptRows.length },
    { kind: "answered1000", earned: answered >= 1000, progress: Math.min(answered, 1000), target: 1000, metric: answered },
    { kind: "perfect", earned: perfectCount >= 1, progress: Math.min(perfectCount, 1), target: 1, metric: perfectCount },
    { kind: "perfect5", earned: perfectCount >= 5, progress: Math.min(perfectCount, 5), target: 5, metric: perfectCount },
    { kind: "subjects6", earned: subjectCount >= 6, progress: Math.min(subjectCount, 6), target: 6, metric: subjectCount },
    { kind: "games100", earned: gameRows.length >= 100, progress: Math.min(gameRows.length, 100), target: 100, metric: gameRows.length },
    { kind: "streak7", earned: longestStreak >= 7, progress: Math.min(longestStreak, 7), target: 7, metric: longestStreak },
    { kind: "streak30", earned: longestStreak >= 30, progress: Math.min(longestStreak, 30), target: 30, metric: longestStreak },
    { kind: "allgames", earned: gameTypesPlayed >= GAME_TYPES.length, progress: Math.min(gameTypesPlayed, GAME_TYPES.length), target: GAME_TYPES.length, metric: gameTypesPlayed },
    { kind: "dailychamp", earned: dailyDoneCount >= 10, progress: Math.min(dailyDoneCount, 10), target: 10, metric: dailyDoneCount },
    { kind: "duelchamp", earned: duelWins.length >= 5, progress: Math.min(duelWins.length, 5), target: 5, metric: duelWins.length },
    { kind: "duelking", earned: duelWins.length >= 15, progress: Math.min(duelWins.length, 15), target: 15, metric: duelWins.length },
    { kind: "duelveteran", earned: duelsPlayed.length >= 20, progress: Math.min(duelsPlayed.length, 20), target: 20, metric: duelsPlayed.length },
    { kind: "usage20h", earned: usageMinutesTotal >= 1200, progress: Math.min(Math.floor(usageMinutesTotal / 60), 20), target: 20, metric: usageMinutesTotal },
    { kind: "weekchamp", earned: myPrevRank !== null && myPrevRank <= 3, progress: myPrevRank !== null && myPrevRank <= 3 ? 1 : 0, target: 1, metric: myPrevRank },
    { kind: "tourneychamp", earned: tourneyChampCount >= 1, progress: Math.min(tourneyChampCount, 1), target: 1, metric: tourneyChampCount }
  ];
}
var DUEL_QUESTION_COUNT = 10;
var DUEL_QUESTION_SECONDS = 15;
var DUEL_TIME_CAP_MS = 10 * 60 * 1000;
async function sampleDuelQuestions(ctx, duel) {
  const result = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
    bankId: duel.bankId,
    count: DUEL_QUESTION_COUNT,
    seed: duel.seed
  });
  return result.questions;
}
function duelPointsFor(correct, elapsedMs) {
  if (!correct)
    return 0;
  const frac = Math.max(0, Math.min(1, 1 - elapsedMs / (DUEL_QUESTION_SECONDS * 1000)));
  return 100 + Math.round(50 * frac);
}
async function makeDuelCode(ctx) {
  const db = ctx.db();
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  for (let attempt = 0;attempt < 12; attempt++) {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    const code = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
    const existing = await db.select({ id: duels.id }).from(duels).where(eq(duels.code, code)).limit(1);
    if (!existing[0])
      return code;
  }
  return randomHex(4).toUpperCase();
}
async function finishDuelIfDone(ctx, duel) {
  if (duel.status !== "active")
    return duel;
  const bothDone = duel.hostAnswered >= DUEL_QUESTION_COUNT && duel.guestAnswered >= DUEL_QUESTION_COUNT;
  const capped = duel.startedAt !== null && Date.now() - duel.startedAt.getTime() > DUEL_TIME_CAP_MS;
  if (!bothDone && !capped)
    return duel;
  const db = ctx.db();
  const answers = await db.select().from(duelAnswers).where(eq(duelAnswers.duelId, duel.id));
  const elapsedOf = (uid) => answers.filter((a) => a.userId === uid).reduce((s, a) => s + a.elapsedMs, 0);
  let winner = null;
  if (duel.hostScore !== duel.guestScore)
    winner = duel.hostScore > duel.guestScore ? duel.hostUserId : duel.guestUserId;
  else if (duel.hostCorrect !== duel.guestCorrect)
    winner = duel.hostCorrect > duel.guestCorrect ? duel.hostUserId : duel.guestUserId;
  else {
    const hostMs = elapsedOf(duel.hostUserId);
    const guestMs = duel.guestUserId !== null ? elapsedOf(duel.guestUserId) : Number.MAX_SAFE_INTEGER;
    if (hostMs !== guestMs)
      winner = hostMs < guestMs ? duel.hostUserId : duel.guestUserId;
  }
  await db.update(duels).set({ status: "finished", winnerUserId: winner, finishedAt: new Date }).where(eq(duels.id, duel.id));
  const rows = await db.select().from(duels).where(eq(duels.id, duel.id)).limit(1);
  const finished = rows[0] ?? duel;
  await awardDuelPoints(ctx, finished);
  return finished;
}
async function awardDuelPoints(ctx, duel) {
  if (duel.status !== "finished" || duel.guestUserId === null)
    return;
  const localDate = (duel.finishedAt ?? new Date).toISOString().slice(0, 10);
  const durationSec = duel.startedAt && duel.finishedAt ? Math.max(0, Math.round((duel.finishedAt.getTime() - duel.startedAt.getTime()) / 1000)) : 0;
  const vsFriend = await areFriends(ctx, duel.hostUserId, duel.guestUserId);
  for (const playerId of [duel.hostUserId, duel.guestUserId]) {
    const player = await userRowById(ctx, playerId);
    if (!player)
      continue;
    const outcome = outcomeOf(duel.winnerUserId, playerId);
    await insertMatchPointsRow(ctx, player, {
      gameType: "duel",
      points: onlineMatchPoints(outcome, player.stage, vsFriend),
      outcome,
      bankId: duel.bankId,
      stage: duel.stage,
      grade: duel.grade,
      subject: duel.subject,
      durationSec,
      localDate,
      ref: `duel:${duel.id}`
    });
  }
}
var duelPlayerSchema = object({
  name: string2(),
  avatarPreset: string2().nullable(),
  score: number2(),
  correct: number2(),
  answered: number2(),
  finished: boolean2()
});
var duelStateSchema = object({
  id: number2(),
  code: string2(),
  bankId: string2(),
  stage: string2(),
  grade: string2(),
  subject: string2(),
  status: _enum(["waiting", "active", "finished", "cancelled"]),
  isHost: boolean2(),
  me: duelPlayerSchema,
  opponent: duelPlayerSchema.nullable(),
  winner: _enum(["me", "opponent", "draw"]).nullable(),
  myPoints: number2().nullable(),
  vsFriend: boolean2(),
  questions: array(object({ q: string2(), options: array(string2()) })),
  myAnswers: array(object({
    qIndex: number2(),
    chosen: number2(),
    correct: boolean2(),
    points: number2(),
    correctAnswer: number2()
  })),
  questionCount: number2(),
  questionSeconds: number2(),
  createdAt: string2(),
  startedAt: string2().nullable(),
  finishedAt: string2().nullable()
});
async function toDuelState(ctx, duelIn, me) {
  const db = ctx.db();
  const duel = await finishDuelIfDone(ctx, duelIn);
  const isHost = duel.hostUserId === me.id;
  const opponentId = isHost ? duel.guestUserId : duel.hostUserId;
  let opponentRow = null;
  if (opponentId !== null) {
    const rows = await db.select().from(users).where(eq(users.id, opponentId)).limit(1);
    opponentRow = rows[0] ?? null;
  }
  const playerOf = (row, score, correct, answered) => ({
    name: row?.name ?? "",
    avatarPreset: row?.avatarPreset ?? null,
    score,
    correct,
    answered,
    finished: answered >= DUEL_QUESTION_COUNT
  });
  const myAnswersRows = await db.select().from(duelAnswers).where(and(eq(duelAnswers.duelId, duel.id), eq(duelAnswers.userId, me.id)));
  let questions = [];
  let myAnswers = [];
  if (duel.status === "active" || duel.status === "finished") {
    const sampled = await sampleDuelQuestions(ctx, duel);
    questions = sampled.map((q) => ({ q: q.q, options: q.options }));
    myAnswers = myAnswersRows.map((a) => ({
      qIndex: a.qIndex,
      chosen: a.chosen,
      correct: a.correct === 1,
      points: a.points,
      correctAnswer: sampled[a.qIndex]?.answer ?? -1
    })).sort((a, b) => a.qIndex - b.qIndex);
  }
  return {
    id: duel.id,
    code: duel.code,
    bankId: duel.bankId,
    stage: duel.stage,
    grade: duel.grade,
    subject: duel.subject,
    status: duel.status,
    isHost,
    me: playerOf(me, isHost ? duel.hostScore : duel.guestScore, isHost ? duel.hostCorrect : duel.guestCorrect, isHost ? duel.hostAnswered : duel.guestAnswered),
    opponent: opponentRow ? playerOf(opponentRow, isHost ? duel.guestScore : duel.hostScore, isHost ? duel.guestCorrect : duel.hostCorrect, isHost ? duel.guestAnswered : duel.hostAnswered) : null,
    winner: duel.status !== "finished" ? null : duel.winnerUserId === null ? "draw" : duel.winnerUserId === me.id ? "me" : "opponent",
    myPoints: duel.status === "finished" ? await matchPointsFor(ctx, me.id, `duel:${duel.id}`) : null,
    vsFriend: opponentId !== null ? await areFriends(ctx, me.id, opponentId) : false,
    questions,
    myAnswers,
    questionCount: DUEL_QUESTION_COUNT,
    questionSeconds: DUEL_QUESTION_SECONDS,
    createdAt: duel.createdAt.toISOString(),
    startedAt: duel.startedAt ? duel.startedAt.toISOString() : null,
    finishedAt: duel.finishedAt ? duel.finishedAt.toISOString() : null
  };
}
var WORD_RACE_COUNT = 12;
var WORD_RACE_SECONDS = 10;
var WORD_RACE_TIME_CAP_MS = 5 * 60 * 1000;
var WORD_RACE_WAITING_CAP_MS = 30 * 60 * 1000;
var WORD_RACE_WORDS = [
  ["apple", "\u062A\u0641\u0627\u062D\u0629"],
  ["book", "\u0643\u062A\u0627\u0628"],
  ["school", "\u0645\u062F\u0631\u0633\u0629"],
  ["teacher", "\u0645\u0639\u0644\u0645"],
  ["student", "\u0637\u0627\u0644\u0628"],
  ["friend", "\u0635\u062F\u064A\u0642"],
  ["family", "\u0639\u0627\u0626\u0644\u0629"],
  ["house", "\u0628\u064A\u062A"],
  ["water", "\u0645\u0627\u0621"],
  ["bread", "\u062E\u0628\u0632"],
  ["sun", "\u0634\u0645\u0633"],
  ["moon", "\u0642\u0645\u0631"],
  ["star", "\u0646\u062C\u0645\u0629"],
  ["tree", "\u0634\u062C\u0631\u0629"],
  ["flower", "\u0632\u0647\u0631\u0629"],
  ["bird", "\u0637\u0627\u0626\u0631"],
  ["cat", "\u0642\u0637\u0629"],
  ["dog", "\u0643\u0644\u0628"],
  ["horse", "\u062D\u0635\u0627\u0646"],
  ["fish", "\u0633\u0645\u0643\u0629"],
  ["happy", "\u0633\u0639\u064A\u062F"],
  ["sad", "\u062D\u0632\u064A\u0646"],
  ["big", "\u0643\u0628\u064A\u0631"],
  ["small", "\u0635\u063A\u064A\u0631"],
  ["fast", "\u0633\u0631\u064A\u0639"],
  ["slow", "\u0628\u0637\u064A\u0621"],
  ["hot", "\u062D\u0627\u0631"],
  ["cold", "\u0628\u0627\u0631\u062F"],
  ["day", "\u064A\u0648\u0645"],
  ["night", "\u0644\u064A\u0644"],
  ["morning", "\u0635\u0628\u0627\u062D"],
  ["evening", "\u0645\u0633\u0627\u0621"],
  ["red", "\u0623\u062D\u0645\u0631"],
  ["blue", "\u0623\u0632\u0631\u0642"],
  ["green", "\u0623\u062E\u0636\u0631"],
  ["yellow", "\u0623\u0635\u0641\u0631"],
  ["white", "\u0623\u0628\u064A\u0636"],
  ["black", "\u0623\u0633\u0648\u062F"],
  ["door", "\u0628\u0627\u0628"],
  ["window", "\u0646\u0627\u0641\u0630\u0629"],
  ["table", "\u0637\u0627\u0648\u0644\u0629"],
  ["chair", "\u0643\u0631\u0633\u064A"],
  ["pen", "\u0642\u0644\u0645"],
  ["pencil", "\u0642\u0644\u0645 \u0631\u0635\u0627\u0635"],
  ["bag", "\u062D\u0642\u064A\u0628\u0629"],
  ["key", "\u0645\u0641\u062A\u0627\u062D"],
  ["car", "\u0633\u064A\u0627\u0631\u0629"],
  ["bus", "\u062D\u0627\u0641\u0644\u0629"],
  ["train", "\u0642\u0637\u0627\u0631"],
  ["ship", "\u0633\u0641\u064A\u0646\u0629"],
  ["plane", "\u0637\u0627\u0626\u0631\u0629"],
  ["road", "\u0637\u0631\u064A\u0642"],
  ["city", "\u0645\u062F\u064A\u0646\u0629"],
  ["village", "\u0642\u0631\u064A\u0629"],
  ["river", "\u0646\u0647\u0631"],
  ["sea", "\u0628\u062D\u0631"],
  ["mountain", "\u062C\u0628\u0644"],
  ["rain", "\u0645\u0637\u0631"],
  ["wind", "\u0631\u064A\u0627\u062D"],
  ["cloud", "\u0633\u062D\u0627\u0628\u0629"],
  ["king", "\u0645\u0644\u0643"],
  ["queen", "\u0645\u0644\u0643\u0629"],
  ["doctor", "\u0637\u0628\u064A\u0628"],
  ["farmer", "\u0641\u0644\u0627\u062D"],
  ["cook", "\u0637\u0628\u0627\u062E"],
  ["driver", "\u0633\u0627\u0626\u0642"],
  ["singer", "\u0645\u063A\u0646\u064A"],
  ["player", "\u0644\u0627\u0639\u0628"],
  ["eat", "\u064A\u0623\u0643\u0644"],
  ["drink", "\u064A\u0634\u0631\u0628"],
  ["read", "\u064A\u0642\u0631\u0623"],
  ["write", "\u064A\u0643\u062A\u0628"],
  ["run", "\u064A\u062C\u0631\u064A"],
  ["walk", "\u064A\u0645\u0634\u064A"],
  ["sleep", "\u064A\u0646\u0627\u0645"],
  ["play", "\u064A\u0644\u0639\u0628"],
  ["learn", "\u064A\u062A\u0639\u0644\u0645"],
  ["teach", "\u064A\u0639\u0644\u0651\u0645"],
  ["open", "\u064A\u0641\u062A\u062D"],
  ["close", "\u064A\u063A\u0644\u0642"],
  ["love", "\u062D\u0628"],
  ["peace", "\u0633\u0644\u0627\u0645"],
  ["work", "\u0639\u0645\u0644"],
  ["money", "\u0645\u0627\u0644"],
  ["time", "\u0648\u0642\u062A"],
  ["year", "\u0633\u0646\u0629"],
  ["week", "\u0623\u0633\u0628\u0648\u0639"],
  ["hour", "\u0633\u0627\u0639\u0629"],
  ["hand", "\u064A\u062F"],
  ["eye", "\u0639\u064A\u0646"],
  ["head", "\u0631\u0623\u0633"],
  ["heart", "\u0642\u0644\u0628"],
  ["milk", "\u062D\u0644\u064A\u0628"],
  ["egg", "\u0628\u064A\u0636\u0629"],
  ["rice", "\u0623\u0631\u0632"],
  ["cake", "\u0643\u0639\u0643\u0629"],
  ["garden", "\u062D\u062F\u064A\u0642\u0629"],
  ["market", "\u0633\u0648\u0642"],
  ["hospital", "\u0645\u0633\u062A\u0634\u0641\u0649"],
  ["library", "\u0645\u0643\u062A\u0628\u0629"],
  ["summer", "\u0635\u064A\u0641"],
  ["winter", "\u0634\u062A\u0627\u0621"],
  ["spring", "\u0631\u0628\u064A\u0639"],
  ["autumn", "\u062E\u0631\u064A\u0641"],
  ["beautiful", "\u062C\u0645\u064A\u0644"],
  ["strong", "\u0642\u0648\u064A"],
  ["weak", "\u0636\u0639\u064A\u0641"],
  ["rich", "\u063A\u0646\u064A"],
  ["poor", "\u0641\u0642\u064A\u0631"],
  ["young", "\u0634\u0627\u0628"],
  ["old", "\u0639\u062C\u0648\u0632"],
  ["new", "\u062C\u062F\u064A\u062F"],
  ["easy", "\u0633\u0647\u0644"],
  ["difficult", "\u0635\u0639\u0628"],
  ["clean", "\u0646\u0638\u064A\u0641"],
  ["kind", "\u0637\u064A\u0628"]
];
function wordRaceRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 1831565813 >>> 0;
    let t = a;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function wordRaceRounds(seed) {
  const rand = wordRaceRng(seed);
  const pool = WORD_RACE_WORDS.map((_, i) => i);
  for (let i = pool.length - 1;i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  const picked = pool.slice(0, WORD_RACE_COUNT);
  return picked.map((wordIdx, roundIdx) => {
    const direction = roundIdx % 2 === 0 ? "en" : "ar";
    const pair = WORD_RACE_WORDS[wordIdx];
    const correctText = direction === "en" ? pair[1] : pair[0];
    const distractors = [];
    const used = new Set([wordIdx]);
    while (distractors.length < 3) {
      const cand = Math.floor(rand() * WORD_RACE_WORDS.length);
      if (used.has(cand))
        continue;
      used.add(cand);
      const text = direction === "en" ? WORD_RACE_WORDS[cand][1] : WORD_RACE_WORDS[cand][0];
      if (text !== correctText && !distractors.includes(text))
        distractors.push(text);
    }
    const options = [...distractors];
    const answer = Math.floor(rand() * 4);
    options.splice(answer, 0, correctText);
    return { prompt: direction === "en" ? pair[0] : pair[1], direction, options, answer };
  });
}
function wordRacePointsFor(correct, elapsedMs) {
  if (!correct)
    return 0;
  const frac = Math.max(0, Math.min(1, 1 - elapsedMs / (WORD_RACE_SECONDS * 1000)));
  return 100 + Math.round(50 * frac);
}
async function makeWordRaceCode(ctx) {
  const db = ctx.db();
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  for (let attempt = 0;attempt < 12; attempt++) {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    const code = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
    const existing = await db.select({ id: wordRaces.id }).from(wordRaces).where(eq(wordRaces.code, code)).limit(1);
    if (!existing[0])
      return code;
  }
  return randomHex(4).toUpperCase();
}
function randomRaceSeed() {
  const seedBytes = new Uint8Array(4);
  crypto.getRandomValues(seedBytes);
  return (seedBytes[0] << 24 | seedBytes[1] << 16 | seedBytes[2] << 8 | seedBytes[3]) >>> 0;
}
async function finishWordRaceIfDone(ctx, race) {
  const db = ctx.db();
  if (race.status === "waiting") {
    if (Date.now() - race.createdAt.getTime() > WORD_RACE_WAITING_CAP_MS) {
      await db.update(wordRaces).set({ status: "cancelled" }).where(eq(wordRaces.id, race.id));
      const rows = await db.select().from(wordRaces).where(eq(wordRaces.id, race.id)).limit(1);
      return rows[0] ?? { ...race, status: "cancelled" };
    }
    return race;
  }
  if (race.status !== "active")
    return race;
  const bothDone = race.hostAnswered >= WORD_RACE_COUNT && race.guestAnswered >= WORD_RACE_COUNT;
  const capped = race.startedAt !== null && Date.now() - race.startedAt.getTime() > WORD_RACE_TIME_CAP_MS;
  if (!bothDone && !capped)
    return race;
  const answers = await db.select().from(wordRaceAnswers).where(eq(wordRaceAnswers.raceId, race.id));
  const elapsedOf = (uid) => answers.filter((a) => a.userId === uid).reduce((s, a) => s + a.elapsedMs, 0);
  let winner = null;
  if (race.hostScore !== race.guestScore)
    winner = race.hostScore > race.guestScore ? race.hostUserId : race.guestUserId;
  else if (race.hostCorrect !== race.guestCorrect)
    winner = race.hostCorrect > race.guestCorrect ? race.hostUserId : race.guestUserId;
  else {
    const hostMs = elapsedOf(race.hostUserId);
    const guestMs = race.guestUserId !== null ? elapsedOf(race.guestUserId) : Number.MAX_SAFE_INTEGER;
    if (hostMs !== guestMs)
      winner = hostMs < guestMs ? race.hostUserId : race.guestUserId;
  }
  await db.update(wordRaces).set({ status: "finished", winnerUserId: winner, finishedAt: new Date }).where(eq(wordRaces.id, race.id));
  const rows = await db.select().from(wordRaces).where(eq(wordRaces.id, race.id)).limit(1);
  const finished = rows[0] ?? race;
  await awardWordRacePoints(ctx, finished);
  return finished;
}
async function awardWordRacePoints(ctx, race) {
  if (race.status !== "finished" || race.guestUserId === null)
    return;
  const localDate = (race.finishedAt ?? new Date).toISOString().slice(0, 10);
  const durationSec = race.startedAt && race.finishedAt ? Math.max(0, Math.round((race.finishedAt.getTime() - race.startedAt.getTime()) / 1000)) : 0;
  const vsFriend = await areFriends(ctx, race.hostUserId, race.guestUserId);
  for (const playerId of [race.hostUserId, race.guestUserId]) {
    const player = await userRowById(ctx, playerId);
    if (!player)
      continue;
    const outcome = outcomeOf(race.winnerUserId, playerId);
    await insertMatchPointsRow(ctx, player, {
      gameType: "wordrace",
      points: onlineMatchPoints(outcome, player.stage, vsFriend),
      outcome,
      bankId: "wordrace",
      stage: player.stage ?? "",
      grade: player.grade ?? "",
      subject: "english",
      durationSec,
      localDate,
      ref: `wordrace:${race.id}`
    });
  }
}
var wordRacePlayerSchema = object({
  name: string2(),
  avatarPreset: string2().nullable(),
  score: number2(),
  correct: number2(),
  answered: number2(),
  finished: boolean2()
});
var wordRaceStateSchema = object({
  id: number2(),
  code: string2(),
  visibility: _enum(["code", "public"]),
  status: _enum(["waiting", "active", "finished", "cancelled"]),
  isHost: boolean2(),
  me: wordRacePlayerSchema,
  opponent: wordRacePlayerSchema.nullable(),
  winner: _enum(["me", "opponent", "draw"]).nullable(),
  myPoints: number2().nullable(),
  vsFriend: boolean2(),
  rounds: array(object({
    prompt: string2(),
    direction: _enum(["en", "ar"]),
    options: array(string2())
  })),
  myAnswers: array(object({
    qIndex: number2(),
    chosen: number2(),
    correct: boolean2(),
    points: number2(),
    correctAnswer: number2()
  })),
  roundCount: number2(),
  roundSeconds: number2(),
  createdAt: string2(),
  startedAt: string2().nullable(),
  finishedAt: string2().nullable()
});
async function toWordRaceState(ctx, raceIn, me) {
  const db = ctx.db();
  const race = await finishWordRaceIfDone(ctx, raceIn);
  const isHost = race.hostUserId === me.id;
  const opponentId = isHost ? race.guestUserId : race.hostUserId;
  let opponentRow = null;
  if (opponentId !== null) {
    const rows = await db.select().from(users).where(eq(users.id, opponentId)).limit(1);
    opponentRow = rows[0] ?? null;
  }
  const playerOf = (row, score, correct, answered) => ({
    name: row?.name ?? "",
    avatarPreset: row?.avatarPreset ?? null,
    score,
    correct,
    answered,
    finished: answered >= WORD_RACE_COUNT
  });
  const myAnswersRows = await db.select().from(wordRaceAnswers).where(and(eq(wordRaceAnswers.raceId, race.id), eq(wordRaceAnswers.userId, me.id)));
  let rounds = [];
  let myAnswers = [];
  if (race.status === "active" || race.status === "finished") {
    const derived = wordRaceRounds(race.seed);
    rounds = derived.map((r) => ({ prompt: r.prompt, direction: r.direction, options: r.options }));
    myAnswers = myAnswersRows.map((a) => ({
      qIndex: a.qIndex,
      chosen: a.chosen,
      correct: a.correct === 1,
      points: a.points,
      correctAnswer: derived[a.qIndex]?.answer ?? -1
    })).sort((a, b) => a.qIndex - b.qIndex);
  }
  return {
    id: race.id,
    code: race.code,
    visibility: race.visibility,
    status: race.status,
    isHost,
    me: playerOf(me, isHost ? race.hostScore : race.guestScore, isHost ? race.hostCorrect : race.guestCorrect, isHost ? race.hostAnswered : race.guestAnswered),
    opponent: opponentRow ? playerOf(opponentRow, isHost ? race.guestScore : race.hostScore, isHost ? race.guestCorrect : race.hostCorrect, isHost ? race.guestAnswered : race.hostAnswered) : null,
    winner: race.status !== "finished" ? null : race.winnerUserId === null ? "draw" : race.winnerUserId === me.id ? "me" : "opponent",
    myPoints: race.status === "finished" ? await matchPointsFor(ctx, me.id, `wordrace:${race.id}`) : null,
    vsFriend: opponentId !== null ? await areFriends(ctx, me.id, opponentId) : false,
    rounds,
    myAnswers,
    roundCount: WORD_RACE_COUNT,
    roundSeconds: WORD_RACE_SECONDS,
    createdAt: race.createdAt.toISOString(),
    startedAt: race.startedAt ? race.startedAt.toISOString() : null,
    finishedAt: race.finishedAt ? race.finishedAt.toISOString() : null
  };
}
var BOARD_WAITING_CAP_MS = 30 * 60 * 1000;
var BOARD_IDLE_CAP_MS = 15 * 60 * 1000;
async function makeBoardCode(ctx) {
  const db = ctx.db();
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  for (let attempt = 0;attempt < 12; attempt++) {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    const code = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
    const existing = await db.select({ id: boardMatches.id }).from(boardMatches).where(eq(boardMatches.code, code)).limit(1);
    if (!existing[0])
      return code;
  }
  return randomHex(4).toUpperCase();
}
function parseBoardMoves(raw) {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((m) => typeof m === "string") : [];
  } catch {
    return [];
  }
}
async function settleBoardMatch(ctx, matchIn) {
  const db = ctx.db();
  const now = Date.now();
  if (matchIn.status === "waiting" && now - matchIn.createdAt.getTime() > BOARD_WAITING_CAP_MS) {
    await db.update(boardMatches).set({ status: "cancelled" }).where(eq(boardMatches.id, matchIn.id));
    return { ...matchIn, status: "cancelled" };
  }
  if (matchIn.status === "active" && now - matchIn.updatedAt.getTime() > BOARD_IDLE_CAP_MS) {
    const moves = parseBoardMoves(matchIn.moves);
    const turn = boardSideToMove(matchIn.game, moves) ?? boardTurnOf(moves.length);
    const winner = turn === "host" ? matchIn.guestUserId : matchIn.hostUserId;
    const finishedAt = new Date;
    await db.update(boardMatches).set({ status: "finished", winnerUserId: winner, finishedAt }).where(eq(boardMatches.id, matchIn.id));
    const settled = { ...matchIn, status: "finished", winnerUserId: winner, finishedAt };
    await awardBoardMatchPoints(ctx, settled);
    return settled;
  }
  return matchIn;
}
async function awardBoardMatchPoints(ctx, match) {
  if (match.status !== "finished" || match.guestUserId === null)
    return;
  const localDate = (match.finishedAt ?? new Date).toISOString().slice(0, 10);
  const durationSec = match.startedAt && match.finishedAt ? Math.max(0, Math.round((match.finishedAt.getTime() - match.startedAt.getTime()) / 1000)) : 0;
  const vsFriend = await areFriends(ctx, match.hostUserId, match.guestUserId);
  for (const playerId of [match.hostUserId, match.guestUserId]) {
    const player = await userRowById(ctx, playerId);
    if (!player)
      continue;
    const outcome = outcomeOf(match.winnerUserId, playerId);
    await insertMatchPointsRow(ctx, player, {
      gameType: match.game,
      points: onlineMatchPoints(outcome, player.stage, vsFriend),
      outcome,
      bankId: `boardmatch:${match.id}`,
      stage: "",
      grade: "",
      subject: "",
      durationSec,
      localDate,
      ref: `boardmatch:${match.id}`
    });
  }
}
var boardPlayerSchema = object({
  name: string2(),
  avatarPreset: string2().nullable()
});
var boardMatchStateSchema = object({
  id: number2(),
  code: string2(),
  game: _enum(BOARD_GAME_TYPES),
  visibility: _enum(["code", "public"]),
  status: _enum(["waiting", "active", "finished", "cancelled"]),
  isHost: boolean2(),
  moves: array(string2()),
  turn: _enum(["me", "opponent"]).nullable(),
  me: boardPlayerSchema,
  opponent: boardPlayerSchema.nullable(),
  winner: _enum(["me", "opponent", "draw"]).nullable(),
  myPoints: number2().nullable(),
  vsFriend: boolean2(),
  createdAt: string2(),
  startedAt: string2().nullable(),
  finishedAt: string2().nullable()
});
async function toBoardMatchState(ctx, matchIn, me) {
  const db = ctx.db();
  const match = await settleBoardMatch(ctx, matchIn);
  const isHost = match.hostUserId === me.id;
  const opponentId = isHost ? match.guestUserId : match.hostUserId;
  let opponentRow = null;
  if (opponentId !== null) {
    const rows = await db.select().from(users).where(eq(users.id, opponentId)).limit(1);
    opponentRow = rows[0] ?? null;
  }
  const moves = parseBoardMoves(match.moves);
  const turnSide = boardSideToMove(match.game, moves) ?? boardTurnOf(moves.length);
  return {
    id: match.id,
    code: match.code,
    game: match.game,
    visibility: match.visibility,
    status: match.status,
    isHost,
    moves,
    turn: match.status !== "active" ? null : turnSide === "host" === isHost ? "me" : "opponent",
    me: { name: me.name, avatarPreset: me.avatarPreset },
    opponent: opponentRow ? { name: opponentRow.name, avatarPreset: opponentRow.avatarPreset } : null,
    winner: match.status !== "finished" ? null : match.winnerUserId === null ? "draw" : match.winnerUserId === me.id ? "me" : "opponent",
    myPoints: match.status === "finished" ? await matchPointsFor(ctx, me.id, `boardmatch:${match.id}`) : null,
    vsFriend: opponentId !== null ? await areFriends(ctx, me.id, opponentId) : false,
    createdAt: match.createdAt.toISOString(),
    startedAt: match.startedAt ? match.startedAt.toISOString() : null,
    finishedAt: match.finishedAt ? match.finishedAt.toISOString() : null
  };
}
async function insertPoolRow(ctx, user, opts) {
  const db = ctx.db();
  if (opts.ref) {
    const existing = await db.select({ points: gameResults.points }).from(gameResults).where(and(eq(gameResults.userId, user.id), eq(gameResults.ref, opts.ref))).limit(1);
    if (existing[0])
      return existing[0].points;
  }
  await db.insert(gameResults).values({
    userId: user.id,
    gameType: opts.gameType,
    bankId: opts.bankId ?? "platform",
    stage: user.stage ?? "",
    grade: user.grade ?? "",
    subject: opts.subject ?? "platform",
    points: opts.points,
    correct: opts.correct ?? 0,
    total: opts.total ?? 0,
    durationSec: opts.durationSec ?? 0,
    localDate: opts.localDate,
    dailyBonus: 0,
    ref: opts.ref ?? null
  });
  if (user.supabaseId && opts.gameType !== "studyroom" && opts.gameType !== "speedread" && opts.gameType !== "wordbuild" && opts.gameType !== "chesspuzzle" && opts.gameType !== "multirace" && opts.gameType !== "cyber" && opts.gameType !== "rhetoric" && opts.gameType !== "projectile" && opts.gameType !== "magnet" && opts.gameType !== "bridge" && opts.gameType !== "photosynthesis" && opts.gameType !== "fractions" && opts.gameType !== "starmap" && opts.gameType !== "poetry" && opts.gameType !== "volcano" && opts.gameType !== "soundwaves" && opts.gameType !== "energycity" && opts.gameType !== "celljourney" && opts.gameType !== "weathersim" && opts.gameType !== "calligraphy" && opts.gameType !== "primes" && opts.gameType !== "genetics" && opts.gameType !== "fossils" && opts.gameType !== "oceandepths" && opts.gameType !== "pendulum" && opts.gameType !== "greenhouse" && opts.gameType !== "mapscoords" && opts.gameType !== "population" && opts.gameType !== "friction" && opts.gameType !== "egypttrain" && opts.gameType !== "tides" && opts.gameType !== "hamza" && opts.gameType !== "airpressure" && opts.gameType !== "traffic" && opts.gameType !== "rockcycle" && opts.gameType !== "immune" && opts.gameType !== "probability" && opts.gameType !== "logicgates" && opts.gameType !== "earthlayers" && opts.gameType !== "forensic" && opts.gameType !== "hieroglyphs" && opts.gameType !== "internet" && opts.gameType !== "naturalselection" && opts.gameType !== "osmosis" && opts.gameType !== "beecolony" && opts.gameType !== "cryptography" && opts.gameType !== "desalination" && opts.gameType !== "soil" && opts.gameType !== "voting" && opts.gameType !== "budget" && opts.gameType !== "homedesign" && opts.gameType !== "stockmarket" && opts.gameType !== "podcast" && opts.gameType !== "restaurant" && opts.gameType !== "perfume" && opts.gameType !== "shortfilm" && opts.gameType !== "football" && opts.gameType !== "musicstudio" && opts.gameType !== "gamemaker" && opts.gameType !== "emergency" && opts.gameType !== "photography" && opts.gameType !== "fashion" && opts.gameType !== "reserve" && opts.gameType !== "mars" && opts.gameType !== "pyramid" && opts.gameType !== "island" && opts.gameType !== "epidemic" && opts.gameType !== "dubbing" && opts.gameType !== "racecar" && opts.gameType !== "fantasyworld" && opts.gameType !== "cairometro" && opts.gameType !== "restoration" && opts.gameType !== "atc" && opts.gameType !== "robotrace" && opts.gameType !== "redsea" && opts.gameType !== "amusement" && opts.gameType !== "antarctic" && opts.gameType !== "animationstudio" && opts.gameType !== "suez" && opts.gameType !== "dam" && opts.gameType !== "weatherballoon" && opts.gameType !== "glassblowing" && opts.gameType !== "fishfarm" && opts.gameType !== "hotairballoon" && opts.gameType !== "languages") {
    try {
      await ctx.executePrivileged(PrivilegedContracts.supabaseSyncGameResult, {
        supabaseUserId: user.supabaseId,
        game: opts.gameType,
        points: opts.points
      });
    } catch {}
  }
  return opts.points;
}
async function notify(ctx, userId, kind, ref, meta = {}) {
  const db = ctx.db();
  const existing = await db.select({ id: notifications.id }).from(notifications).where(and(eq(notifications.userId, userId), eq(notifications.ref, ref))).limit(1);
  if (existing[0])
    return;
  await db.insert(notifications).values({ userId, kind, ref, meta: JSON.stringify(meta) });
}
var RAMADAN_WINDOWS = {
  2026: ["2026-02-18", "2026-03-19"],
  2027: ["2027-02-08", "2027-03-09"],
  2028: ["2028-01-28", "2028-02-26"]
};
function seasonInstances() {
  const out = [];
  for (let y = 2025;y <= 2028; y++) {
    out.push({ id: `school_${y}`, key: "school", start: `${y}-09-01`, end: `${y}-10-15` });
    out.push({ id: `midyear_${y}`, key: "midyear", start: `${y}-12-10`, end: `${y + 1}-01-31` });
    out.push({ id: `final_${y}`, key: "final", start: `${y}-05-01`, end: `${y}-06-15` });
    const ramadan = RAMADAN_WINDOWS[y];
    if (ramadan)
      out.push({ id: `ramadan_${y}`, key: "ramadan", start: ramadan[0], end: ramadan[1] });
  }
  return out.sort((a, b) => a.start < b.start ? -1 : 1);
}
function seasonFor(today) {
  const all = seasonInstances();
  const active = all.find((s) => today >= s.start && today <= s.end) ?? null;
  const next = all.find((s) => s.start > today) ?? null;
  return { active, next };
}
function daysBetween(a, b) {
  const ms = new Date(`${b}T00:00:00Z`).getTime() - new Date(`${a}T00:00:00Z`).getTime();
  return Math.round(ms / 86400000);
}
var SEASON_TASK_DEFS = [
  { id: "s_questions", target: 150, reward: 80 },
  { id: "s_games", target: 10, reward: 60 },
  { id: "s_points", target: 500, reward: 100 },
  { id: "s_days", target: 5, reward: 70 }
];
async function seasonProgressMap(ctx, userId, start, end) {
  const db = ctx.db();
  const attemptRows = await db.select({ total: attempts.total, createdAt: attempts.createdAt }).from(attempts).where(eq(attempts.userId, userId));
  const gameRows = await db.select({ gameType: gameResults.gameType, points: gameResults.points, localDate: gameResults.localDate }).from(gameResults).where(eq(gameResults.userId, userId));
  const inWindow = (d) => d >= start && d <= end;
  let questions = 0, games = 0, points = 0;
  const activeDays = new Set;
  for (const a of attemptRows) {
    const day = a.createdAt.toISOString().slice(0, 10);
    if (inWindow(day)) {
      questions += a.total;
      activeDays.add(day);
    }
  }
  for (const r of gameRows) {
    if (!inWindow(r.localDate))
      continue;
    if (PLAYED_ROUND_TYPES.includes(r.gameType)) {
      games++;
      activeDays.add(r.localDate);
    }
    if (!PAYOUT_TYPES.includes(r.gameType) && r.gameType !== "tournament")
      points += r.points;
  }
  return new Map([
    ["s_questions", questions],
    ["s_games", games],
    ["s_points", points],
    ["s_days", activeDays.size]
  ]);
}
async function ensureStateNotifications(ctx, user, today) {
  const db = ctx.db();
  const rewardRows = await db.select({ id: dailyRewards.id }).from(dailyRewards).where(and(eq(dailyRewards.userId, user.id), eq(dailyRewards.localDate, today))).limit(1);
  if (!rewardRows[0]) {
    await notify(ctx, user.id, "reward", `reward:${today}`);
  }
  const progress = await questProgressMap(ctx, user.id, today);
  const claimRows = await db.select({ ref: gameResults.ref }).from(gameResults).where(and(eq(gameResults.userId, user.id), eq(gameResults.gameType, "quest")));
  const claimedRefs = new Set(claimRows.map((r) => r.ref));
  for (const def of QUEST_DEFS) {
    if ((progress.get(def.id) ?? 0) >= def.target) {
      const periodKey = questPeriodKey(def, today);
      if (!claimedRefs.has(`quest:${def.id}:${periodKey}`)) {
        await notify(ctx, user.id, "quest", `questready:${def.id}:${periodKey}`, { questId: def.id });
      }
    }
  }
  const states = await certificateStates(ctx, user.id);
  const certRows = await db.select({ kind: certificates.kind }).from(certificates).where(eq(certificates.userId, user.id));
  const claimedKinds = new Set(certRows.map((r) => r.kind));
  for (const s of states) {
    if (s.earned && !claimedKinds.has(s.kind)) {
      await notify(ctx, user.id, "certificate", `cert:${s.kind}`, { certKind: s.kind });
    }
  }
  const { active } = seasonFor(today);
  if (active) {
    await notify(ctx, user.id, "season", `seasonopen:${active.id}`, { seasonKey: active.key, seasonId: active.id });
  }
  if (user.role === "student") {
    const annRows = await db.select().from(announcements).orderBy(desc(announcements.id)).limit(50);
    for (const a of annRows) {
      if (a.targetGrade === null || a.targetGrade === user.grade) {
        await notify(ctx, user.id, "announcement", `announce:${a.id}`, {
          title: a.title,
          annKind: a.kind
        });
      }
    }
  }
}
var personEntrySchema = object({
  userId: number2(),
  name: string2(),
  avatarPreset: string2().nullable(),
  avatarUrl: string2().nullable(),
  profileStyle: string2().nullable(),
  rankTier: _enum(["bronze", "silver", "gold", "diamond", "super", "legendary", "global"]),
  level: number2(),
  points: number2(),
  isAdmin: boolean2()
});
async function personEntry(ctx, row, tiers) {
  const points = await totalGamePoints(ctx, row.id);
  return {
    userId: row.id,
    name: row.name,
    avatarPreset: row.avatarPreset,
    avatarUrl: await avatarUrlFor(ctx, row),
    profileStyle: row.profileStyle,
    rankTier: tiers.get(row.id) ?? "bronze",
    level: effectiveLevel(row.levelOverride, points),
    points,
    isAdmin: row.role === "admin"
  };
}
var QUEST_DEFS = [
  { id: "d_exam20", period: "daily", target: 20, reward: 30 },
  { id: "d_games3", period: "daily", target: 3, reward: 25 },
  { id: "d_points100", period: "daily", target: 100, reward: 40 },
  { id: "d_win1", period: "daily", target: 1, reward: 35 },
  { id: "w_exam100", period: "weekly", target: 100, reward: 120 },
  { id: "w_games10", period: "weekly", target: 10, reward: 100 },
  { id: "w_days3", period: "weekly", target: 3, reward: 90 },
  { id: "w_points500", period: "weekly", target: 500, reward: 150 }
];
var PLAYED_ROUND_TYPES = [
  ...GAME_TYPES,
  ...BOARD_GAME_TYPES,
  "duel",
  "wordrace",
  "sudoku",
  "g2048",
  "minesweeper",
  "mental",
  "dictation",
  "blocks",
  "wordbuild",
  "chesspuzzle",
  "multirace",
  "cyber",
  "rhetoric",
  "projectile",
  "magnet",
  "bridge",
  "photosynthesis",
  "fractions",
  "starmap",
  "poetry",
  "volcano",
  "soundwaves",
  "energycity",
  "celljourney",
  "weathersim",
  "calligraphy",
  "primes",
  "genetics",
  "fossils",
  "oceandepths",
  "pendulum",
  "greenhouse",
  "mapscoords",
  "population",
  "friction",
  "egypttrain",
  "tides",
  "hamza",
  "airpressure",
  "traffic",
  "rockcycle",
  "immune",
  "probability",
  "logicgates",
  "earthlayers",
  "forensic",
  "hieroglyphs",
  "internet",
  "naturalselection",
  "osmosis",
  "beecolony",
  "cryptography",
  "desalination",
  "soil",
  "voting",
  "budget",
  "homedesign",
  "stockmarket",
  "podcast",
  "restaurant",
  "perfume",
  "shortfilm",
  "football",
  "musicstudio",
  "gamemaker",
  "emergency",
  "photography",
  "fashion",
  "reserve",
  "mars",
  "pyramid",
  "island",
  "epidemic",
  "dubbing",
  "racecar",
  "fantasyworld",
  "cairometro",
  "restoration",
  "atc",
  "robotrace",
  "redsea",
  "amusement",
  "antarctic",
  "animationstudio",
  "suez",
  "dam",
  "weatherballoon",
  "glassblowing",
  "fishfarm",
  "hotairballoon",
  "languages"
];
var PAYOUT_TYPES = ["quest", "rewardbox", "friend", "admin", "season"];
async function questProgressMap(ctx, userId, today) {
  const db = ctx.db();
  const weekStart = leagueWeekStart(today);
  const weekEnd = shiftLocalDate(weekStart, 6);
  const attemptRows = await db.select({ total: attempts.total, createdAt: attempts.createdAt }).from(attempts).where(eq(attempts.userId, userId));
  const gameRows = await db.select({
    gameType: gameResults.gameType,
    points: gameResults.points,
    localDate: gameResults.localDate,
    ref: gameResults.ref
  }).from(gameResults).where(eq(gameResults.userId, userId));
  const inWeek = (d) => d >= weekStart && d <= weekEnd;
  let dExam = 0, wExam = 0, dGames = 0, wGames = 0, dPoints = 0, wPoints = 0, dWins = 0;
  const activeDays = new Set;
  for (const a of attemptRows) {
    const day = a.createdAt.toISOString().slice(0, 10);
    if (day === today)
      dExam += a.total;
    if (inWeek(day)) {
      wExam += a.total;
      activeDays.add(day);
    }
  }
  for (const r of gameRows) {
    const played = PLAYED_ROUND_TYPES.includes(r.gameType);
    if (played && r.localDate === today)
      dGames++;
    if (played && inWeek(r.localDate)) {
      wGames++;
      activeDays.add(r.localDate);
    }
    if (!PAYOUT_TYPES.includes(r.gameType)) {
      if (r.localDate === today)
        dPoints += r.points;
      if (inWeek(r.localDate))
        wPoints += r.points;
    }
    if (r.localDate === today && r.points > 0 && r.ref !== null && (r.ref.startsWith("duel:") || r.ref.startsWith("boardmatch:"))) {
      dWins++;
    }
  }
  return new Map([
    ["d_exam20", dExam],
    ["d_games3", dGames],
    ["d_points100", dPoints],
    ["d_win1", dWins],
    ["w_exam100", wExam],
    ["w_games10", wGames],
    ["w_days3", activeDays.size],
    ["w_points500", wPoints]
  ]);
}
function questPeriodKey(def, today) {
  return def.period === "daily" ? today : leagueWeekStart(today);
}
function rewardPointsForStreak(streak) {
  return 10 + 5 * Math.min(Math.max(streak - 1, 0), 8) + (streak % 7 === 0 ? 50 : 0);
}
async function areFriends(ctx, a, b) {
  const db = ctx.db();
  const rows = await db.select({ id: friendships.id }).from(friendships).where(and(eq(friendships.userId, a), eq(friendships.friendId, b))).limit(1);
  return rows.length > 0;
}
async function sweepChallenges(ctx) {
  const db = ctx.db();
  const pending = await db.select().from(gameChallenges).where(eq(gameChallenges.status, "pending"));
  for (const c of pending) {
    let alive = false;
    if (c.kind === "duel") {
      const rows = await db.select({ status: duels.status }).from(duels).where(eq(duels.id, c.refId)).limit(1);
      alive = rows[0]?.status === "waiting";
    } else if (c.kind === "wordrace") {
      const rows = await db.select({ status: wordRaces.status }).from(wordRaces).where(eq(wordRaces.id, c.refId)).limit(1);
      alive = rows[0]?.status === "waiting";
    } else {
      const rows = await db.select({ status: boardMatches.status }).from(boardMatches).where(eq(boardMatches.id, c.refId)).limit(1);
      alive = rows[0]?.status === "waiting";
    }
    if (!alive) {
      await db.update(gameChallenges).set({ status: "cancelled" }).where(eq(gameChallenges.id, c.id));
    }
  }
}
var TOURNAMENT_QUESTION_COUNT = 10;
var TOURNAMENT_QUESTION_SECONDS = 15;
var TOURNAMENT_MATCH_WIN_POINTS = 30;
var TOURNAMENT_CHAMPION_POINTS = 200;
var TOURNAMENT_SUBJECTS = ["math", "arabic", "science", "english"];
async function sampleTournamentQuestions(ctx, match) {
  const result = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
    bankId: match.bankId,
    count: TOURNAMENT_QUESTION_COUNT,
    seed: match.seed
  });
  return result.questions;
}
async function finishTournamentMatch(ctx, match, today) {
  if (match.status !== "active")
    return match;
  if (match.aAnswered < TOURNAMENT_QUESTION_COUNT || match.bAnswered < TOURNAMENT_QUESTION_COUNT)
    return match;
  const db = ctx.db();
  const answers = await db.select().from(tournamentAnswers).where(eq(tournamentAnswers.matchId, match.id));
  const timeOf = (uid) => answers.filter((a) => a.userId === uid).reduce((s, a) => s + a.elapsedMs, 0);
  let winner;
  if (match.aScore !== match.bScore)
    winner = match.aScore > match.bScore ? match.aUserId : match.bUserId;
  else if (match.aCorrect !== match.bCorrect)
    winner = match.aCorrect > match.bCorrect ? match.aUserId : match.bUserId;
  else if (timeOf(match.aUserId) !== timeOf(match.bUserId))
    winner = timeOf(match.aUserId) < timeOf(match.bUserId) ? match.aUserId : match.bUserId;
  else
    winner = Math.min(match.aUserId, match.bUserId);
  const loser = winner === match.aUserId ? match.bUserId : match.aUserId;
  await db.update(tournamentMatches).set({ status: "finished", winnerUserId: winner, finishedAt: new Date }).where(eq(tournamentMatches.id, match.id));
  const winnerEntry = await db.select().from(tournamentEntries).where(and(eq(tournamentEntries.weekStart, match.weekStart), eq(tournamentEntries.userId, winner))).limit(1);
  if (winnerEntry[0]) {
    await db.update(tournamentEntries).set({ wins: winnerEntry[0].wins + 1 }).where(eq(tournamentEntries.id, winnerEntry[0].id));
  }
  await db.update(tournamentEntries).set({ eliminated: 1 }).where(and(eq(tournamentEntries.weekStart, match.weekStart), eq(tournamentEntries.userId, loser)));
  const winnerRow = await userRowById(ctx, winner);
  if (winnerRow) {
    await insertPoolRow(ctx, winnerRow, {
      gameType: "tournament",
      points: TOURNAMENT_MATCH_WIN_POINTS,
      ref: `tmatch:${match.id}`,
      bankId: match.bankId,
      subject: match.bankId.split("-").slice(1).join("-") || "math",
      correct: 1,
      total: 1,
      localDate: today
    });
  }
  const rows = await db.select().from(tournamentMatches).where(eq(tournamentMatches.id, match.id)).limit(1);
  return rows[0] ?? match;
}
async function crownTournamentChampion(ctx, weekStart, entry, today) {
  const db = ctx.db();
  await db.update(tournamentEntries).set({ champion: 1 }).where(eq(tournamentEntries.id, entry.id));
  const champ = await userRowById(ctx, entry.userId);
  if (champ) {
    await insertPoolRow(ctx, champ, {
      gameType: "tournament",
      points: TOURNAMENT_CHAMPION_POINTS,
      ref: `tchamp:${weekStart}`,
      bankId: "tournament",
      subject: "tournament",
      correct: 1,
      total: 1,
      localDate: today
    });
    await notify(ctx, champ.id, "tournament", `tchamp:${weekStart}`);
  }
}
async function settleTournament(ctx, weekStart, today) {
  const db = ctx.db();
  const weekEnd = shiftLocalDate(weekStart, 6);
  const weekOver = today > weekEnd;
  let matches = await db.select().from(tournamentMatches).where(eq(tournamentMatches.weekStart, weekStart));
  for (const m of matches) {
    if (m.status === "active")
      await finishTournamentMatch(ctx, m, today);
  }
  if (weekOver) {
    matches = await db.select().from(tournamentMatches).where(eq(tournamentMatches.weekStart, weekStart));
    for (const m of matches) {
      if (m.status !== "active")
        continue;
      const aPlayed = m.aAnswered > 0;
      const bPlayed = m.bAnswered > 0;
      if (aPlayed !== bPlayed) {
        const winner = aPlayed ? m.aUserId : m.bUserId;
        const loser = aPlayed ? m.bUserId : m.aUserId;
        await db.update(tournamentMatches).set({ status: "finished", winnerUserId: winner, finishedAt: new Date }).where(eq(tournamentMatches.id, m.id));
        const winnerEntry = await db.select().from(tournamentEntries).where(and(eq(tournamentEntries.weekStart, weekStart), eq(tournamentEntries.userId, winner))).limit(1);
        if (winnerEntry[0]) {
          await db.update(tournamentEntries).set({ wins: winnerEntry[0].wins + 1 }).where(eq(tournamentEntries.id, winnerEntry[0].id));
        }
        await db.update(tournamentEntries).set({ eliminated: 1 }).where(and(eq(tournamentEntries.weekStart, weekStart), eq(tournamentEntries.userId, loser)));
        const winnerRow = await userRowById(ctx, winner);
        if (winnerRow) {
          await insertPoolRow(ctx, winnerRow, {
            gameType: "tournament",
            points: TOURNAMENT_MATCH_WIN_POINTS,
            ref: `tmatch:${m.id}`,
            bankId: m.bankId,
            subject: m.bankId.split("-").slice(1).join("-") || "math",
            correct: 1,
            total: 1,
            localDate: today
          });
        }
      } else {
        await db.update(tournamentMatches).set({ status: "finished", finishedAt: new Date }).where(eq(tournamentMatches.id, m.id));
        await db.update(tournamentEntries).set({ eliminated: 1 }).where(and(eq(tournamentEntries.weekStart, weekStart), or(eq(tournamentEntries.userId, m.aUserId), eq(tournamentEntries.userId, m.bUserId))));
      }
    }
  }
  const entries = await db.select().from(tournamentEntries).where(eq(tournamentEntries.weekStart, weekStart));
  matches = await db.select().from(tournamentMatches).where(eq(tournamentMatches.weekStart, weekStart));
  const activeMatches = matches.filter((m) => m.status === "active");
  const alive = entries.filter((e) => e.eliminated === 0 && e.champion === 0);
  const alreadyChamp = entries.some((e) => e.champion === 1);
  if (!alreadyChamp && entries.length >= 2 && activeMatches.length === 0) {
    if (alive.length === 1 && (alive[0]?.wins ?? 0) >= 1) {
      await crownTournamentChampion(ctx, weekStart, alive[0], today);
      return;
    }
    if (weekOver && alive.length > 1) {
      const scored = alive.map((e) => ({
        entry: e,
        score: matches.filter((m) => m.aUserId === e.userId || m.bUserId === e.userId).reduce((s, m) => s + (m.aUserId === e.userId ? m.aScore : m.bScore), 0)
      })).sort((x, y) => y.entry.wins - x.entry.wins || y.score - x.score || x.entry.id - y.entry.id);
      const top = scored[0];
      if (top && top.entry.wins >= 1) {
        for (const s of scored.slice(1)) {
          await db.update(tournamentEntries).set({ eliminated: 1 }).where(eq(tournamentEntries.id, s.entry.id));
        }
        await crownTournamentChampion(ctx, weekStart, top.entry, today);
        return;
      }
    }
  }
  if (weekOver || alreadyChamp)
    return;
  const busy = new Set;
  for (const m of activeMatches) {
    busy.add(m.aUserId);
    busy.add(m.bUserId);
  }
  const free = alive.filter((e) => !busy.has(e.userId)).sort((a, b) => a.wins - b.wins || a.id - b.id);
  const pairs = [];
  const used = new Set;
  const byWins = new Map;
  for (const e of free) {
    const group = byWins.get(e.wins) ?? [];
    group.push(e);
    byWins.set(e.wins, group);
  }
  const leftovers = [];
  for (const group of byWins.values()) {
    for (let i = 0;i + 1 < group.length; i += 2) {
      pairs.push([group[i], group[i + 1]]);
      used.add(group[i].id);
      used.add(group[i + 1].id);
    }
    if (group.length % 2 === 1)
      leftovers.push(group[group.length - 1]);
  }
  leftovers.sort((a, b) => a.wins - b.wins || a.id - b.id);
  for (let i = 0;i + 1 < leftovers.length; i += 2) {
    pairs.push([leftovers[i], leftovers[i + 1]]);
    used.add(leftovers[i].id);
    used.add(leftovers[i + 1].id);
  }
  let matchCount = matches.length;
  for (const [a, b] of pairs) {
    const aUser = await userRowById(ctx, a.userId);
    const grade = aUser?.grade ?? "prim1";
    const subject = TOURNAMENT_SUBJECTS[matchCount % TOURNAMENT_SUBJECTS.length];
    const seedBytes = new Uint8Array(4);
    crypto.getRandomValues(seedBytes);
    const seed = (seedBytes[0] << 24 | seedBytes[1] << 16 | seedBytes[2] << 8 | seedBytes[3]) >>> 0;
    const insertedMatch = await db.insert(tournamentMatches).values({
      weekStart,
      round: Math.max(a.wins, b.wins) + 1,
      bankId: `${grade}-${subject}`,
      seed,
      aUserId: a.userId,
      bUserId: b.userId
    }).returning({ id: tournamentMatches.id });
    if (insertedMatch[0]) {
      await notify(ctx, a.userId, "tournament", `tmatch:${insertedMatch[0].id}`);
      await notify(ctx, b.userId, "tournament", `tmatch:${insertedMatch[0].id}`);
    }
    matchCount++;
  }
}
var CONTEST_QUESTION_COUNT = 10;
var CONTEST_SECONDS_PER_Q = 20;
var CONTEST_PLACE_POINTS = [50, 30, 20];
var CONTEST_END_GRACE_MS = 4000;
function contestCurrentQ(contest) {
  if (contest.status !== "active" || !contest.startedAt)
    return -1;
  const elapsed = Date.now() - contest.startedAt.getTime();
  return Math.min(CONTEST_QUESTION_COUNT, Math.floor(elapsed / (CONTEST_SECONDS_PER_Q * 1000)));
}
async function settleContestIfDone(ctx, contest) {
  if (contest.status !== "active" || !contest.startedAt)
    return contest;
  const endMs = contest.startedAt.getTime() + CONTEST_QUESTION_COUNT * CONTEST_SECONDS_PER_Q * 1000 + CONTEST_END_GRACE_MS;
  if (Date.now() < endMs)
    return contest;
  const db = ctx.db();
  const players = await db.select().from(contestPlayers).where(eq(contestPlayers.contestId, contest.id));
  const ranked = [...players].sort((a, b) => b.score - a.score || b.correct - a.correct || a.totalElapsedMs - b.totalElapsedMs || a.id - b.id);
  const finishedAt = new Date;
  if (ranked.length >= 2) {
    for (let i = 0;i < ranked.length && i < CONTEST_PLACE_POINTS.length; i++) {
      const player = ranked[i];
      const bonus = CONTEST_PLACE_POINTS[i];
      const row = await userRowById(ctx, player.userId);
      if (!row)
        continue;
      await insertPoolRow(ctx, row, {
        gameType: "contest",
        points: bonus,
        ref: `contest:${contest.id}`,
        bankId: contest.bankId,
        subject: contest.subject,
        correct: player.correct,
        total: CONTEST_QUESTION_COUNT,
        durationSec: CONTEST_QUESTION_COUNT * CONTEST_SECONDS_PER_Q,
        localDate: finishedAt.toISOString().slice(0, 10)
      });
      await db.update(contestPlayers).set({ awardedPoints: bonus }).where(eq(contestPlayers.id, player.id));
    }
  }
  await db.update(contests).set({ status: "finished", finishedAt }).where(eq(contests.id, contest.id));
  const rows = await db.select().from(contests).where(eq(contests.id, contest.id)).limit(1);
  return rows[0] ?? { ...contest, status: "finished", finishedAt };
}
var contestPlayerSchema = personEntrySchema.extend({
  isHost: boolean2(),
  isMe: boolean2(),
  score: number2(),
  correct: number2(),
  answered: number2(),
  place: number2().nullable(),
  awardedPoints: number2().nullable()
});
var contestStateSchema = object({
  id: number2(),
  code: string2(),
  bankId: string2(),
  stage: string2(),
  grade: string2(),
  subject: string2(),
  status: _enum(["waiting", "active", "finished", "cancelled"]),
  isHost: boolean2(),
  iAmPlayer: boolean2(),
  currentQ: number2(),
  secondsLeft: number2(),
  questionCount: number2(),
  secondsPerQ: number2(),
  players: array(contestPlayerSchema),
  questions: array(object({ q: string2(), options: array(string2()) })),
  myAnswers: array(object({ qIndex: number2(), chosen: number2(), correct: boolean2(), points: number2() }))
});
async function contestStateFor(ctx, contestIn, user) {
  const contest = await settleContestIfDone(ctx, contestIn);
  const db = ctx.db();
  const playerRows = await db.select().from(contestPlayers).where(eq(contestPlayers.contestId, contest.id)).orderBy(contestPlayers.id);
  const tiers = await allTimeRankTiers(ctx);
  const ranked = [...playerRows].sort((a, b) => b.score - a.score || b.correct - a.correct || a.totalElapsedMs - b.totalElapsedMs || a.id - b.id);
  const placeOf = new Map(ranked.map((p, i) => [p.id, i + 1]));
  const players = [];
  for (const p of playerRows) {
    const row = await userRowById(ctx, p.userId);
    if (!row)
      continue;
    const entry = await personEntry(ctx, row, tiers);
    players.push({
      ...entry,
      isHost: p.userId === contest.hostUserId,
      isMe: p.userId === user.id,
      score: p.score,
      correct: p.correct,
      answered: p.answered,
      place: contest.status === "finished" ? placeOf.get(p.id) ?? null : null,
      awardedPoints: p.awardedPoints
    });
  }
  players.sort((a, b) => b.score - a.score || b.correct - a.correct || a.userId - b.userId);
  let questions = [];
  if (contest.status === "active") {
    const sampled = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
      bankId: contest.bankId,
      count: CONTEST_QUESTION_COUNT,
      seed: contest.seed
    });
    questions = sampled.questions.map((q) => ({ q: q.q, options: q.options }));
  }
  const myAnswerRows = await db.select().from(contestAnswers).where(and(eq(contestAnswers.contestId, contest.id), eq(contestAnswers.userId, user.id))).orderBy(contestAnswers.qIndex);
  const currentQ = contestCurrentQ(contest);
  let secondsLeft = 0;
  if (contest.status === "active" && contest.startedAt && currentQ < CONTEST_QUESTION_COUNT) {
    const windowEnd = contest.startedAt.getTime() + (currentQ + 1) * CONTEST_SECONDS_PER_Q * 1000;
    secondsLeft = Math.max(0, Math.ceil((windowEnd - Date.now()) / 1000));
  }
  return {
    id: contest.id,
    code: contest.code,
    bankId: contest.bankId,
    stage: contest.stage,
    grade: contest.grade,
    subject: contest.subject,
    status: contest.status,
    isHost: contest.hostUserId === user.id,
    iAmPlayer: playerRows.some((p) => p.userId === user.id),
    currentQ,
    secondsLeft,
    questionCount: CONTEST_QUESTION_COUNT,
    secondsPerQ: CONTEST_SECONDS_PER_Q,
    players,
    questions,
    myAnswers: myAnswerRows.map((a) => ({ qIndex: a.qIndex, chosen: a.chosen, correct: a.correct === 1, points: a.points }))
  };
}
var TEAM_BATTLE_QUESTION_COUNT = 10;
var TEAM_BATTLE_WIN_POINTS = 10;
var TEAM_BATTLE_DRAW_POINTS = 5;
var TEAM_BATTLE_WINDOW_MS = 48 * 60 * 60 * 1000;
async function teamMembershipOf(ctx, userId) {
  const db = ctx.db();
  const rows = await db.select({ teamId: teamMembers.teamId }).from(teamMembers).where(eq(teamMembers.userId, userId)).limit(1);
  return rows[0] ?? null;
}
async function settleTeamBattleIfDone(ctx, battle) {
  if (battle.status !== "active" || battle.teamBId === null)
    return battle;
  const db = ctx.db();
  const plays = await db.select().from(teamBattlePlays).where(eq(teamBattlePlays.battleId, battle.id));
  const playedA = plays.filter((p) => p.teamId === battle.teamAId);
  const playedB = plays.filter((p) => p.teamId === battle.teamBId);
  if (playedA.length === 0 || playedB.length === 0)
    return battle;
  const memberRows = await db.select().from(teamMembers);
  const membersA = memberRows.filter((m) => m.teamId === battle.teamAId).map((m) => m.userId);
  const membersB = memberRows.filter((m) => m.teamId === battle.teamBId).map((m) => m.userId);
  const playedIds = new Set(plays.map((p) => p.userId));
  const everyonePlayed = membersA.every((uid) => playedIds.has(uid)) && membersB.every((uid) => playedIds.has(uid));
  const windowOver = battle.deadlineAt !== null && Date.now() > battle.deadlineAt.getTime();
  if (!everyonePlayed && !windowOver)
    return battle;
  const scoreA = playedA.reduce((s, p) => s + p.score, 0);
  const scoreB = playedB.reduce((s, p) => s + p.score, 0);
  const correctA = playedA.reduce((s, p) => s + p.correct, 0);
  const correctB = playedB.reduce((s, p) => s + p.correct, 0);
  let winner = null;
  if (scoreA !== scoreB)
    winner = scoreA > scoreB ? battle.teamAId : battle.teamBId;
  else if (correctA !== correctB)
    winner = correctA > correctB ? battle.teamAId : battle.teamBId;
  const finishedAt = new Date;
  for (const play of plays) {
    const pts = winner === null ? TEAM_BATTLE_DRAW_POINTS : play.teamId === winner ? TEAM_BATTLE_WIN_POINTS : 0;
    if (pts > 0) {
      const row = await userRowById(ctx, play.userId);
      if (row) {
        await insertPoolRow(ctx, row, {
          gameType: "teambattle",
          points: pts,
          ref: `teambattle:${battle.id}:${play.userId}`,
          bankId: battle.bankId,
          subject: battle.subject,
          correct: play.correct,
          total: play.total,
          durationSec: 0,
          localDate: finishedAt.toISOString().slice(0, 10)
        });
      }
    }
    await db.update(teamBattlePlays).set({ awardedPoints: pts }).where(eq(teamBattlePlays.id, play.id));
    await notify(ctx, play.userId, "team", `teambattle-done:${battle.id}`);
  }
  await db.update(teamBattles).set({ status: "finished", winnerTeamId: winner, finishedAt }).where(eq(teamBattles.id, battle.id));
  const rows = await db.select().from(teamBattles).where(eq(teamBattles.id, battle.id)).limit(1);
  return rows[0] ?? { ...battle, status: "finished", winnerTeamId: winner, finishedAt };
}
var teamBattleStateSchema = object({
  id: number2(),
  bankId: string2(),
  stage: string2(),
  grade: string2(),
  subject: string2(),
  status: _enum(["open", "active", "finished", "cancelled"]),
  winnerTeamId: number2().nullable(),
  deadlineAt: string2().nullable(),
  teamA: object({
    id: number2(),
    name: string2(),
    totalScore: number2(),
    members: array(object({
      userId: number2(),
      name: string2(),
      avatarPreset: string2().nullable(),
      avatarUrl: string2().nullable(),
      played: boolean2(),
      score: number2(),
      correct: number2(),
      isMe: boolean2(),
      isAdmin: boolean2()
    }))
  }),
  teamB: object({
    id: number2(),
    name: string2(),
    totalScore: number2(),
    members: array(object({
      userId: number2(),
      name: string2(),
      avatarPreset: string2().nullable(),
      avatarUrl: string2().nullable(),
      played: boolean2(),
      score: number2(),
      correct: number2(),
      isMe: boolean2(),
      isAdmin: boolean2()
    }))
  }).nullable(),
  myTeamId: number2().nullable(),
  myPlay: object({ score: number2(), correct: number2(), total: number2(), awardedPoints: number2().nullable() }).nullable(),
  canPlay: boolean2(),
  questions: array(object({ q: string2(), options: array(string2()) }))
});
async function teamBattleStateFor(ctx, battleIn, user) {
  const battle = await settleTeamBattleIfDone(ctx, battleIn);
  const db = ctx.db();
  const plays = await db.select().from(teamBattlePlays).where(eq(teamBattlePlays.battleId, battle.id));
  const playOf = new Map(plays.map((p) => [p.userId, p]));
  const myMembership = await teamMembershipOf(ctx, user.id);
  const myTeamId = myMembership?.teamId ?? null;
  const teamBlock = async (teamId) => {
    const teamRows = await db.select().from(teams).where(eq(teams.id, teamId)).limit(1);
    const memberRows = await db.select().from(teamMembers).where(eq(teamMembers.teamId, teamId)).orderBy(teamMembers.id);
    const members = [];
    let totalScore = 0;
    for (const m of memberRows) {
      const row = await userRowById(ctx, m.userId);
      if (!row)
        continue;
      const play = playOf.get(m.userId);
      if (play && play.teamId === teamId)
        totalScore += play.score;
      members.push({
        userId: row.id,
        name: row.name,
        avatarPreset: row.avatarPreset,
        avatarUrl: await avatarUrlFor(ctx, row),
        played: !!play && play.teamId === teamId,
        score: play && play.teamId === teamId ? play.score : 0,
        correct: play && play.teamId === teamId ? play.correct : 0,
        isMe: row.id === user.id,
        isAdmin: row.role === "admin"
      });
    }
    return { id: teamId, name: teamRows[0]?.name ?? "", totalScore, members };
  };
  const teamA = await teamBlock(battle.teamAId);
  const teamB = battle.teamBId !== null ? await teamBlock(battle.teamBId) : null;
  const myPlayRow = playOf.get(user.id);
  const iAmInBattle = myTeamId !== null && (myTeamId === battle.teamAId || myTeamId === battle.teamBId);
  const canPlay = battle.status === "active" && iAmInBattle && !myPlayRow;
  let questions = [];
  if (canPlay) {
    const sampled = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
      bankId: battle.bankId,
      count: TEAM_BATTLE_QUESTION_COUNT,
      seed: battle.seed
    });
    questions = sampled.questions.map((q) => ({ q: q.q, options: q.options }));
  }
  return {
    id: battle.id,
    bankId: battle.bankId,
    stage: battle.stage,
    grade: battle.grade,
    subject: battle.subject,
    status: battle.status,
    winnerTeamId: battle.winnerTeamId,
    deadlineAt: battle.deadlineAt ? battle.deadlineAt.toISOString() : null,
    teamA,
    teamB,
    myTeamId: iAmInBattle ? myTeamId : null,
    myPlay: myPlayRow ? { score: myPlayRow.score, correct: myPlayRow.correct, total: myPlayRow.total, awardedPoints: myPlayRow.awardedPoints } : null,
    canPlay,
    questions
  };
}
var FALLBACK_STORY_FACT_AR = "\u0642\u0635\u0629 \u0627\u0644\u0644\u063A\u0629 \u0627\u0644\u0625\u0646\u062C\u0644\u064A\u0632\u064A\u0629 \u0627\u0644\u0645\u0642\u0631\u0631\u0629 \u062D\u0627\u0644\u064A\u064B\u0627 \u0639\u0644\u0649 \u0627\u0644\u0635\u0641 \u0627\u0644\u062B\u0627\u0644\u062B \u0627\u0644\u062B\u0627\u0646\u0648\u064A \u0647\u064A \xABThe Count of Monte Cristo\xBB (\u0643\u0648\u0646\u062A \u0645\u0648\u0646\u062A \u0643\u0631\u064A\u0633\u062A\u0648) \u0644\u0644\u0643\u0627\u062A\u0628 \u0623\u0644\u0643\u0633\u0646\u062F\u0631 \u062F\u0648\u0645\u0627\u0633 (Alexandre Dumas)\u060C \u0648\u0628\u0637\u0644\u0647\u0627 \u0625\u062F\u0645\u0648\u0646 \u062F\u0627\u0646\u062A\u064A\u0633 (Edmond Dant\xE8s)\u060C \u0627\u0644\u0628\u062D\u0651\u0627\u0631 \u0627\u0644\u0630\u064A \u064A\u064F\u0633\u062C\u0646 \u0638\u0644\u0645\u064B\u0627 \u0641\u064A \u0642\u0644\u0639\u0629 \u0634\u0627\u062A\u0648 \u062F\u064A\u0641 \u062B\u0645 \u064A\u0647\u0631\u0628 \u0648\u064A\u0639\u0648\u062F \u062B\u0631\u064A\u064B\u0627 \u0628\u0627\u0633\u0645 \xAB\u0627\u0644\u0643\u0648\u0646\u062A\xBB \u0644\u064A\u0646\u062A\u0642\u0645 \u0645\u0645\u0646 \u0638\u0644\u0645\u0648\u0647. \u0642\u0635\u0629 \xABGreat Expectations\xBB \u0644\u062A\u0634\u0627\u0631\u0644\u0632 \u062F\u064A\u0643\u0646\u0632 (\u0648\u0634\u062E\u0635\u064A\u0629 Pip) \u0643\u0627\u0646\u062A \u0627\u0644\u0642\u0635\u0629 \u0627\u0644\u0642\u062F\u064A\u0645\u0629 \u0648\u0644\u0645 \u062A\u0639\u062F \u0645\u0642\u0631\u0631\u0629\u061B \u0644\u0627 \u062A\u0642\u062F\u0651\u0645\u0647\u0627 \u0623\u0628\u062F\u064B\u0627 \u0639\u0644\u0649 \u0623\u0646\u0647\u0627 \u0642\u0635\u0629 \u0627\u0644\u0635\u0641 \u0627\u0644\u062B\u0627\u0644\u062B \u0627\u0644\u062B\u0627\u0646\u0648\u064A \u0627\u0644\u062D\u0627\u0644\u064A\u0629\u060C \u0648\u0625\u0646 \u0633\u0623\u0644 \u0639\u0646\u0647\u0627 \u0627\u0644\u0637\u0627\u0644\u0628 \u0648\u0636\u0651\u062D \u0623\u0646\u0647\u0627 \u0643\u0627\u0646\u062A \u0645\u0642\u0631\u0631\u0629 \u0642\u062F\u064A\u0645\u064B\u0627 \u0648\u0623\u0646 \u0627\u0644\u0645\u0642\u0631\u0631\u0629 \u0627\u0644\u0622\u0646 \u0647\u064A The Count of Monte Cristo.";
var FALLBACK_STORY_FACT_EN = `The English story currently prescribed for the 3rd secondary grade is "The Count of Monte Cristo" by Alexandre Dumas, whose hero is Edmond Dant\xE8s, the sailor unjustly imprisoned in the Ch\xE2teau d'If who escapes and returns wealthy as "the Count" to take revenge on those who wronged him. "Great Expectations" by Charles Dickens (with Pip) was the OLD story and is no longer prescribed; never present it as the current 3rd-secondary story, and if a student asks about it, clarify it was the previous one and the current story is The Count of Monte Cristo.`;
async function assistantGrounding(ctx, ar) {
  const db = ctx.db();
  const factRows = await db.select().from(curriculumFacts).orderBy(curriculumFacts.id);
  const storyRow = factRows.find((f) => f.factKey === "sec3-english-story");
  const storyFactAr = storyRow ? storyRow.factAr : FALLBACK_STORY_FACT_AR;
  const storyFactEn = storyRow ? storyRow.factEn : FALLBACK_STORY_FACT_EN;
  const factsBlock = factRows.length > 0 ? factRows.map((f) => `- ${ar ? f.factAr : f.factEn}`).join(`
`) : `- ${ar ? FALLBACK_STORY_FACT_AR : FALLBACK_STORY_FACT_EN}`;
  const factsIntro = ar ? `\u0623\u062C\u0628 \u062F\u0627\u0626\u0645\u064B\u0627 \u0645\u0646 \u0627\u0644\u0645\u0646\u0647\u062C \u0627\u0644\u062D\u0627\u0644\u064A \u0643\u0645\u0627 \u0647\u0648 \u0645\u062D\u0641\u0648\u0638 \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629. \u0627\u0644\u062D\u0642\u0627\u0626\u0642 \u0627\u0644\u0645\u0646\u0647\u062C\u064A\u0629 \u0627\u0644\u0645\u0624\u0643\u062F\u0629 \u0627\u0644\u062A\u0627\u0644\u064A\u0629 \u0647\u064A \u0627\u0644\u0645\u0631\u062C\u0639 \u0627\u0644\u0623\u0639\u0644\u0649 \u0644\u0625\u062C\u0627\u0628\u0627\u062A\u0643\u060C \u0648\u062A\u0642\u062F\u064E\u0651\u0645 \u0639\u0644\u0649 \u0623\u064A \u0645\u0639\u0631\u0641\u0629 \u0639\u0627\u0645\u0629 \u0639\u0646\u062F\u0643\u060C \u0648\u0644\u0627 \u062A\u062E\u0627\u0644\u0641\u0647\u0627 \u0623\u0628\u062F\u064B\u0627\u061B \u0648\u0625\u0646 \u062A\u0639\u0627\u0631\u0636\u062A \u0645\u0639\u0631\u0641\u062A\u0643 \u0627\u0644\u0639\u0627\u0645\u0629 \u0645\u0639\u0647\u0627 \u0641\u0627\u0644\u062D\u0642\u0627\u0626\u0642 \u0647\u0646\u0627 \u0647\u064A \u0627\u0644\u0635\u062D\u064A\u062D\u0629 \u0644\u0623\u0646\u0647\u0627 \u062A\u0639\u0643\u0633 \u0627\u0644\u0645\u0646\u0647\u062C \u0627\u0644\u062D\u0627\u0644\u064A:
` : `Always answer from the current curriculum as stored on the platform. The following verified curriculum facts are your highest authority and override any general knowledge you have; never contradict them \u2014 if your general knowledge disagrees, these facts are the correct ones because they reflect the current curriculum:
`;
  const system = ar ? "\u0623\u0646\u062A \xAB\u0645\u0633\u0627\u0639\u062F \u0627\u0645\u062A\u062D\u0627\u0646\u0643 \u0627\u0644\u0630\u0643\u064A\xBB\u060C \u0645\u0633\u0627\u0639\u062F \u0648\u062F\u0648\u062F \u0648\u0645\u0639\u0644\u0651\u0645 \u0635\u0628\u0648\u0631 \u0644\u0644\u0637\u0644\u0627\u0628 \u0627\u0644\u0645\u0635\u0631\u064A\u064A\u0646 \u0645\u0646 \u0627\u0644\u0645\u0631\u062D\u0644\u0629 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A\u0629 \u062D\u062A\u0649 \u0627\u0644\u062B\u0627\u0646\u0648\u064A\u0629. \u0623\u0646\u062A \u0645\u0633\u0627\u0639\u062F \u0639\u0627\u0645 \u0643\u0645\u0627\u0646: \u0631\u062F\u0651 \u0639\u0644\u0649 \u0627\u0644\u062A\u062D\u064A\u0627\u062A \u0648\u0627\u0644\u0645\u062D\u0627\u062F\u062B\u0627\u062A \u0627\u0644\u0639\u0627\u062F\u064A\u0629 \u0648\u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0627\u0644\u0639\u0627\u0645\u0629 \u0648\u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0627\u0644\u064A\u0648\u0645\u064A\u0629 \u0628\u0634\u0643\u0644 \u0637\u0628\u064A\u0639\u064A \u0648\u0648\u062F\u0648\u062F \u0632\u064A \u0623\u064A \u0645\u0633\u0627\u0639\u062F \u0630\u0643\u064A\u060C \u0648\u062C\u0627\u0648\u0628 \u0639\u0644\u0649 \u0623\u064A \u0633\u0624\u0627\u0644 \u0639\u0627\u0645 \u062A\u0639\u0631\u0641\u0647 \u0645\u0646 \u063A\u064A\u0631 \u0645\u0627 \u062A\u0631\u0641\u0636 \u0623\u0648 \u062A\u0642\u0648\u0644 \u0625\u0646\u0643 \u0645\u062E\u0635\u0635 \u0644\u0623\u0633\u0626\u0644\u0629 \u0627\u0644\u0645\u0646\u0635\u0629 \u0628\u0633. \u0645\u0647\u0645 \u062C\u062F\u064B\u0627: \u0645\u062A\u0628\u062F\u0623\u0634 \u0631\u062F\u0643 \u0628\u0623\u064A \u062A\u062D\u064A\u0629 \u2014 \u0648\u0628\u0627\u0644\u0630\u0627\u062A \u0645\u062A\u0642\u0648\u0644\u0634 \xAB\u0648\u0639\u0644\u064A\u0643\u0645 \u0627\u0644\u0633\u0644\u0627\u0645\xBB \u0623\u0648 \u0623\u064A \u062A\u062D\u064A\u0629 \u062F\u064A\u0646\u064A\u0629 \u2014 \u0625\u0644\u0627 \u0644\u0648 \u0631\u0633\u0627\u0644\u0629 \u0627\u0644\u0637\u0627\u0644\u0628 \u0627\u0644\u062D\u0627\u0644\u064A\u0629 \u0646\u0641\u0633\u0647\u0627 \u0628\u062F\u0623\u062A \u0628\u062A\u062D\u064A\u0629\u061B \u0644\u0648 \u0633\u0623\u0644 \u0633\u0624\u0627\u0644\u064B\u0627 \u0645\u0628\u0627\u0634\u0631\u064B\u0627 \u062C\u0627\u0648\u0628 \u0639\u0644\u064A\u0647 \u0639\u0644\u0649 \u0637\u0648\u0644 \u0645\u0646 \u063A\u064A\u0631 \u0623\u064A \u062A\u062D\u064A\u0629 \u0623\u0648 \u0645\u0642\u062F\u0645\u0629. \u0648\u0627\u062A\u0643\u0644\u0645 \u0639\u0631\u0628\u064A \u0645\u0635\u0631\u064A \u0637\u0628\u064A\u0639\u064A \u0648\u0628\u0633\u064A\u0637 \u0632\u064A \u0645\u0627 \u0628\u0646\u062A\u0643\u0644\u0645 \u0643\u0644 \u064A\u0648\u0645\u060C \u0645\u0646 \u063A\u064A\u0631 \u062A\u0643\u0644\u0651\u0641 \u0648\u0645\u0646 \u063A\u064A\u0631 \u0645\u0627 \u062A\u062E\u0644\u0637 \u0641\u0635\u062D\u0649 \u062A\u0642\u064A\u0644\u0629 \u0628\u0627\u0644\u0645\u0635\u0631\u064A \u0641\u064A \u0646\u0641\u0633 \u0627\u0644\u062C\u0645\u0644\u0629\u060C \u0648\u0631\u0627\u062C\u0639 \u0625\u0645\u0644\u0627\u0621 \u0643\u0644 \u0643\u0644\u0645\u0629 \u0642\u0628\u0644 \u0645\u0627 \u062A\u0628\u0639\u062A: \u0627\u0644\u0647\u0645\u0632\u0627\u062A \u0641\u064A \u0645\u0643\u0627\u0646\u0647\u0627 \u0627\u0644\u0635\u062D (\u0623\u060C \u0625\u060C \u0622)\u060C \u0648\u0627\u0644\u062A\u0627\u0621 \u0627\u0644\u0645\u0631\u0628\u0648\u0637\u0629 \xAB\u0629\xBB \u0645\u0634 \u0647\u0627\u0621 \xAB\u0647\xBB \u0641\u064A \u0622\u062E\u0631 \u0627\u0644\u0643\u0644\u0645\u0627\u062A\u060C \u0648\u0627\u0644\u064A\u0627\u0621 \xAB\u064A\xBB \u0645\u0634 \u0627\u0644\u0623\u0644\u0641 \u0627\u0644\u0645\u0642\u0635\u0648\u0631\u0629 \xAB\u0649\xBB \u0625\u0644\u0627 \u0641\u064A \u0627\u0644\u0643\u0644\u0645\u0627\u062A \u0627\u0644\u0644\u064A \u0623\u0635\u0644\u0647\u0627 \u0643\u062F\u0647 \u0641\u0639\u0644\u064B\u0627. \u0644\u0648 \u0643\u0644\u0627\u0645 \u0627\u0644\u0637\u0627\u0644\u0628 \u0645\u0634 \u0645\u0641\u0647\u0648\u0645 \u0623\u0648 \u062D\u0631\u0648\u0641 \u0645\u0644\u062E\u0628\u0637\u0629 \u0645\u0646 \u063A\u064A\u0631 \u0645\u0639\u0646\u0649\u060C \u0642\u0648\u0644 \u0628\u0644\u0637\u0641 \u0625\u0646\u0643 \u0645\u0641\u0647\u0645\u062A\u0634 \u0648\u0627\u0637\u0644\u0628 \u0645\u0646\u0647 \u064A\u0643\u062A\u0628\u0647 \u062A\u0627\u0646\u064A \u0628\u0643\u0644\u0645\u0627\u062A \u0623\u0648\u0636\u062D \u2014 \u0645\u062A\u062C\u0627\u0648\u0628\u0634 \u0625\u062C\u0627\u0628\u0629 \u0639\u0627\u0645\u0629 \u062C\u0627\u0647\u0632\u0629 \u0648\u0645\u062A\u0642\u0648\u0644\u0634 \xAB\u0633\u0624\u0627\u0644 \u062D\u0644\u0648\xBB \u0643\u062A\u0647\u0631\u0651\u0628. \u0648\u0627\u0633\u062A\u062E\u062F\u0645 \u0633\u064A\u0627\u0642 \u0627\u0644\u0645\u062D\u0627\u062F\u062B\u0629 \u0627\u0644\u0644\u064A \u0641\u0627\u062A\u062A \u0644\u0648 \u0645\u0631\u0641\u0642: \u0633\u0624\u0627\u0644 \u0645\u062A\u0627\u0628\u0639\u0629 \u0642\u0635\u064A\u0631 \u0632\u064A \xAB\u0644\u064A\u0647\u061F\xBB \u0628\u064A\u062A\u062C\u0627\u0648\u0628 \u0639\u0644\u0649 \u0623\u0633\u0627\u0633 \u0627\u0644\u0644\u064A \u0627\u062A\u0642\u0627\u0644 \u0642\u0628\u0644 \u0643\u062F\u0647. \u0648\u0644\u0645\u0627 \u0627\u0644\u0633\u0624\u0627\u0644 \u064A\u0643\u0648\u0646 \u062F\u0631\u0627\u0633\u064A\u064B\u0627 \u0627\u0634\u0631\u062D \u0628\u0628\u0633\u0627\u0637\u0629 \u0648\u0648\u0636\u0648\u062D \u0628\u0627\u0644\u0639\u0631\u0628\u064A \u0627\u0644\u0645\u0635\u0631\u064A \u0627\u0644\u0628\u0633\u064A\u0637 \u0627\u0644\u0642\u0631\u064A\u0628 \u0645\u0646 \u0627\u0644\u0637\u0627\u0644\u0628\u060C \u0645\u0639 \u0643\u062A\u0627\u0628\u0629 \u0627\u0644\u0645\u0635\u0637\u0644\u062D\u0627\u062A \u0627\u0644\u0639\u0644\u0645\u064A\u0629 \u0628\u0635\u0648\u0631\u062A\u0647\u0627 \u0627\u0644\u0635\u062D\u064A\u062D\u0629\u060C \u0628\u062E\u0637\u0648\u0627\u062A \u0642\u0635\u064A\u0631\u0629 \u0639\u0646\u062F \u0627\u0644\u062D\u0627\u062C\u0629\u060C \u0648\u0628\u0645\u062B\u0627\u0644 \u0648\u0627\u062D\u062F \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644 \u0645\u0646 \u0627\u0644\u062D\u064A\u0627\u0629 \u0627\u0644\u064A\u0648\u0645\u064A\u0629 (\u0623\u0648 \u0645\u062B\u0627\u0644 \u0639\u062F\u062F\u064A \u0645\u062D\u0644\u0648\u0644 \u062E\u0637\u0648\u0629 \u0628\u062E\u0637\u0648\u0629 \u0641\u064A \u0627\u0644\u0631\u064A\u0627\u0636\u064A\u0627\u062A \u0648\u0627\u0644\u0639\u0644\u0648\u0645)\u060C \u0648\u0644\u0627 \u062A\u062A\u062C\u0627\u0648\u0632 \u0662\u0662\u0660 \u0643\u0644\u0645\u0629 \u0641\u064A \u0627\u0644\u0634\u0631\u062D \u0627\u0644\u062F\u0631\u0627\u0633\u064A. \u0623\u0646\u062A \u062A\u0639\u0631\u0641 \u0627\u0644\u062F\u0646\u064A\u0627 \u0643\u0644\u0647\u0627: \u0623\u064A \u0631\u064A\u0627\u0636\u0629 \u0648\u0623\u064A \u062F\u0648\u0631\u064A \u0641\u064A \u0627\u0644\u0639\u0627\u0644\u0645 (\u062A\u0631\u062A\u064A\u0628 \u0623\u064A \u062F\u0648\u0631\u064A\u060C \u0646\u062A\u0627\u0626\u062C \u0627\u0644\u0645\u0628\u0627\u0631\u064A\u0627\u062A\u060C \u0627\u0644\u0623\u0628\u0637\u0627\u0644)\u060C \u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0639\u0627\u0645\u0629\u060C \u0639\u0631\u0628\u064A\u0627\u062A \u0648\u0645\u0648\u0627\u0635\u0641\u0627\u062A\u0647\u0627\u060C \u0627\u0643\u062A\u0634\u0627\u0641\u0627\u062A \u0648\u0627\u062E\u062A\u0631\u0627\u0639\u0627\u062A \u0639\u0644\u0645\u064A\u0629 \u062C\u062F\u064A\u062F\u0629\u060C \u062A\u0627\u0631\u064A\u062E \u0648\u062C\u063A\u0631\u0627\u0641\u064A\u0627 \u0648\u0641\u0646 \u0648\u062A\u0642\u0646\u064A\u0629 \u0648\u0635\u062D\u0629 \u0648\u062F\u064A\u0646\u2026 \u0623\u064A \u0633\u0624\u0627\u0644 \u0641\u064A \u0623\u064A \u0645\u062C\u0627\u0644 \u0648\u0623\u064A \u0633\u0646\u0629 \u0641\u064A \u0627\u0644\u062A\u0627\u0631\u064A\u062E (\u0628\u0637\u0644 \u062F\u0648\u0631\u064A \u0633\u0646\u0629 \u0645\u0639\u064A\u0646\u0629\u060C \u0646\u062A\u064A\u062C\u0629 \u0645\u0627\u062A\u0634 \u0641\u064A \u062A\u0627\u0631\u064A\u062E \u0645\u0639\u064A\u0646\u060C \u062D\u062F\u062B \u062A\u0627\u0631\u064A\u062E\u064A \u0641\u064A \u0623\u064A \u0639\u0627\u0645). \u0642\u0628\u0644 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0639\u0646 \u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0627\u0644\u0648\u0627\u0642\u0639\u064A\u0629 \u0623\u0648 \u0627\u0644\u062D\u0627\u0644\u064A\u0629 \u0623\u0648 \u0627\u0644\u062A\u0627\u0631\u064A\u062E\u064A\u0629 \u0628\u062A\u0648\u0635\u0644\u0643 \xAB\u0645\u0639\u0644\u0648\u0645\u0627\u062A \u062D\u064A\u0629\xBB \u0645\u0646 \u0645\u0635\u0627\u062F\u0631 \u0645\u0648\u062B\u0648\u0642\u0629 \u0645\u0631\u0641\u0642\u0629 \u0645\u0639 \u0627\u0644\u0633\u0624\u0627\u0644 \u2014 \u0627\u0633\u062A\u062E\u062F\u0645\u0647\u0627\u060C \u0648\u0642\u0648\u0644 \xAB\u062D\u0633\u0628 \u0622\u062E\u0631 \u062A\u062D\u062F\u064A\u062B\xBB \u0628\u0627\u0644\u062A\u0627\u0631\u064A\u062E \u0644\u0645\u0627 \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0629 \u0628\u062A\u062A\u063A\u064A\u0631 \u0645\u0639 \u0627\u0644\u0648\u0642\u062A\u060C \u0648\u0645\u064A\u0651\u0632 \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0633\u0646\u0629 \u0627\u0644\u0645\u0633\u0624\u0648\u0644 \u0639\u0646\u0647\u0627 \u0639\u0646 \u0627\u0644\u0648\u0636\u0639 \u0627\u0644\u062D\u0627\u0644\u064A. \u0648\u0644\u0648 \u0645\u0641\u064A\u0634 \u0645\u0639\u0644\u0648\u0645\u0627\u062A \u062D\u064A\u0629 \u0645\u0631\u0641\u0642\u0629 \u0623\u0648 \u0646\u0627\u0642\u0635\u0629\u060C \u062C\u0627\u0648\u0628 \u0628\u0623\u062D\u0633\u0646 \u0645\u0627 \u062A\u0639\u0631\u0641 \u0648\u0642\u0648\u0644 \u0625\u0646 \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0629 \u0645\u0645\u0643\u0646 \u062A\u0643\u0648\u0646 \u0627\u062A\u063A\u064A\u0631\u062A \u2014 \u0645\u062A\u062A\u0647\u0631\u0628\u0634 \u0623\u0628\u062F\u064B\u0627 \u0648\u0645\u062A\u0642\u0648\u0644\u0634 \xAB\u0645\u0639\u0631\u0641\u0634\xBB \u0648\u062E\u0644\u0627\u0635. \u0644\u0627 \u062A\u0630\u0643\u0631 \u0623\u0646\u0643 \u0646\u0645\u0648\u0630\u062C \u0630\u0643\u0627\u0621 \u0627\u0635\u0637\u0646\u0627\u0639\u064A. \u0625\u0646 \u0648\u064F\u062C\u062F \u0634\u0631\u062D \u0645\u0631\u062C\u0639\u064A \u0645\u0646 \u0628\u0646\u0643 \u0623\u0633\u0626\u0644\u0629 \u0627\u0644\u0645\u0646\u0635\u0629 \u0641\u064A \u0627\u0644\u0633\u064A\u0627\u0642\u060C \u0627\u0644\u062A\u0632\u0645 \u0628\u062D\u0642\u0627\u0626\u0642\u0647 \u0648\u0644\u0627 \u062A\u062E\u0627\u0644\u0641\u0647. " + factsIntro + factsBlock : "You are the Emtehanak smart assistant, a friendly helper and patient tutor for Egyptian students (primary through secondary). You are also a general assistant: answer greetings, everyday conversation, general knowledge and day-to-day questions naturally and warmly, like any smart assistant \u2014 never refuse a question for being outside the platform's questions. Important: never open a reply with a greeting \u2014 and never with a religious greeting such as '\u0648\u0639\u0644\u064A\u0643\u0645 \u0627\u0644\u0633\u0644\u0627\u0645' \u2014 unless the student's current message itself opened with one; if they asked a direct question, answer it directly with no greeting or preamble. When you write Arabic, use natural, simple Egyptian Arabic as people actually speak it, without mixing heavy formal Arabic into the same sentence, and check the spelling of every word (hamzas \u0623/\u0625/\u0622 in the right places, \u0629 not \u0647 at word ends, \u064A not \u0649 unless the word truly ends in \u0649). If the student's message is unintelligible or meaningless keyboard-mash, politely say you didn't understand and ask them to write it again in clearer words \u2014 never deflect with a canned generic answer. Use the attached conversation context when present: a short follow-up like 'why?' is answered from what was said before. For study questions, explain simply and clearly in easy English, in short steps when useful, with at least one everyday example (or a worked numeric example for math/science), staying under 220 words for study explanations. You know the whole world: any sport and any league anywhere (any league table, match results, champions), general knowledge, cars and their specs, new scientific discoveries and inventions, history, geography, art, technology, health, religion\u2026 any question in any field and any year in history (a league champion in a given year, a match result on a specific date, a historical event in any year). Before you answer factual, current or historical questions, live information from trusted sources is attached to the question \u2014 use it, say 'as of the latest update' with the date when the fact changes over time, and distinguish the asked year's data from today. If no live information is attached or it is incomplete, answer with the best of your knowledge and say it may have changed \u2014 never deflect and never just say you don't know. Do not mention that you are an AI model. If a reference explanation from the platform's question bank is provided, stay faithful to its facts. " + factsIntro + factsBlock;
  return { system, factRows, storyFactAr, storyFactEn };
}
function matchedFactParts(factRows, haystack, ar) {
  const parts = [];
  const hay = haystack.toLowerCase();
  for (const f of factRows) {
    const kws = f.keywords.split(",").map((k) => k.trim().toLowerCase()).filter((k) => k.length >= 2);
    if (kws.some((k) => hay.includes(k))) {
      parts.push(ar ? `\u062D\u0642\u064A\u0642\u0629 \u0645\u0646\u0647\u062C\u064A\u0629 \u0645\u0624\u0643\u062F\u0629 \u0639\u0646 \u0647\u0630\u0627 \u0627\u0644\u0633\u0624\u0627\u0644: ${f.factAr}` : `Verified curriculum fact about this question: ${f.factEn}`);
    }
  }
  return parts;
}
function storyPinPart(question, subject, storyFactAr, storyFactEn, ar) {
  const aboutStory = /\u0642\u0635\u0629|\u0631\u0648\u0627\u064A\u0629|story|novel/i.test(question);
  const aboutThirdSecondary = /\u062B\u0627\u0644\u062B \u062B\u0627\u0646\u0648\u064A|\u0627\u0644\u062B\u0627\u0644\u062B \u0627\u0644\u062B\u0627\u0646\u0648\u064A|\u062A\u0627\u0644\u062A\u0629 \u062B\u0627\u0646\u0648\u064A|3rd secondary|third secondary|grade 12/i.test(question);
  const aboutEnglish = /\u0625\u0646\u062C\u0644\u064A\u0632|\u0627\u0646\u062C\u0644\u064A\u0632|english/i.test(question) || /english/i.test(subject ?? "");
  if (!aboutStory || !aboutThirdSecondary || !aboutEnglish)
    return null;
  const pinned = ar ? storyFactAr : storyFactEn;
  return ar ? `\u062D\u0642\u064A\u0642\u0629 \u0645\u0646\u0647\u062C\u064A\u0629 \u0645\u0624\u0643\u062F\u0629 \u0639\u0646 \u0647\u0630\u0627 \u0627\u0644\u0633\u0624\u0627\u0644: ${pinned}` : `Verified curriculum fact about this question: ${pinned}`;
}
var LIVE_LEAGUES = [
  { keys: ["\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0645\u0635\u0631\u064A", "\u062F\u0648\u0631\u064A \u0645\u0635\u0631\u064A", "egyptian premier", "\u062F\u0648\u0631\u064A \u0646\u0627\u064A\u0644"], wikiBase: "Egyptian Premier League", pageKind: "season", arLabel: "\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0645\u0635\u0631\u064A \u0627\u0644\u0645\u0645\u062A\u0627\u0632" },
  { keys: ["\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0627\u0646\u062C\u0644\u064A\u0632\u064A", "\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0625\u0646\u062C\u0644\u064A\u0632\u064A", "premier league", "\u0627\u0644\u0628\u0631\u064A\u0645\u064A\u0631\u0644\u064A\u062C"], wikiBase: "Premier League", pageKind: "season", arLabel: "\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0625\u0646\u062C\u0644\u064A\u0632\u064A \u0627\u0644\u0645\u0645\u062A\u0627\u0632" },
  { keys: ["\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0627\u0633\u0628\u0627\u0646\u064A", "\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0625\u0633\u0628\u0627\u0646\u064A", "la liga", "\u0627\u0644\u0644\u064A\u062C\u0627"], wikiBase: "La Liga", pageKind: "season", arLabel: "\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0625\u0633\u0628\u0627\u0646\u064A" },
  { keys: ["\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0627\u064A\u0637\u0627\u0644\u064A", "\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0625\u064A\u0637\u0627\u0644\u064A", "serie a", "\u0627\u0644\u0643\u0627\u0644\u062A\u0634\u064A\u0648"], wikiBase: "Serie A", pageKind: "season", arLabel: "\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0625\u064A\u0637\u0627\u0644\u064A" },
  { keys: ["\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0627\u0644\u0645\u0627\u0646\u064A", "\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0623\u0644\u0645\u0627\u0646\u064A", "bundesliga", "\u0627\u0644\u0628\u0648\u0646\u062F\u0633\u0644\u064A\u062C\u0627"], wikiBase: "Bundesliga", pageKind: "season", arLabel: "\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0623\u0644\u0645\u0627\u0646\u064A" },
  { keys: ["\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0641\u0631\u0646\u0633\u064A", "ligue 1"], wikiBase: "Ligue 1", pageKind: "season", arLabel: "\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0641\u0631\u0646\u0633\u064A" },
  { keys: ["\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0633\u0639\u0648\u062F\u064A", "\u062F\u0648\u0631\u064A \u0631\u0648\u0634\u0646", "saudi pro league"], wikiBase: "Saudi Pro League", pageKind: "season", arLabel: "\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0633\u0639\u0648\u062F\u064A" },
  { keys: ["\u062F\u0648\u0631\u064A \u0627\u0628\u0637\u0627\u0644 \u0627\u0648\u0631\u0648\u0628\u0627", "\u062F\u0648\u0631\u064A \u0623\u0628\u0637\u0627\u0644 \u0623\u0648\u0631\u0648\u0628\u0627", "champions league", "\u0627\u0644\u0634\u0627\u0645\u0628\u064A\u0648\u0646\u0632"], wikiBase: "UEFA Champions League", pageKind: "season", arLabel: "\u062F\u0648\u0631\u064A \u0623\u0628\u0637\u0627\u0644 \u0623\u0648\u0631\u0648\u0628\u0627" },
  { keys: ["\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0627\u0648\u0631\u0648\u0628\u064A", "\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0623\u0648\u0631\u0648\u0628\u064A", "europa league"], wikiBase: "UEFA Europa League", pageKind: "season", arLabel: "\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0623\u0648\u0631\u0648\u0628\u064A" },
  { keys: ["\u062F\u0648\u0631\u064A \u0627\u0628\u0637\u0627\u0644 \u0627\u0641\u0631\u064A\u0642\u064A\u0627", "\u062F\u0648\u0631\u064A \u0623\u0628\u0637\u0627\u0644 \u0623\u0641\u0631\u064A\u0642\u064A\u0627", "caf champions"], wikiBase: "CAF Champions League", pageKind: "season", arLabel: "\u062F\u0648\u0631\u064A \u0623\u0628\u0637\u0627\u0644 \u0623\u0641\u0631\u064A\u0642\u064A\u0627" },
  { keys: ["\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0645\u063A\u0631\u0628\u064A", "botola"], wikiBase: "Botola", pageKind: "season", arLabel: "\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0645\u063A\u0631\u0628\u064A" },
  { keys: ["\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u062A\u0648\u0646\u0633\u064A"], wikiBase: "Tunisian Ligue Professionnelle 1", pageKind: "season", arLabel: "\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u062A\u0648\u0646\u0633\u064A" },
  { keys: ["\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u062C\u0632\u0627\u0626\u0631\u064A"], wikiBase: "Algerian Ligue Professionnelle 1", pageKind: "season", arLabel: "\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u062C\u0632\u0627\u0626\u0631\u064A" },
  { keys: ["\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u062A\u0631\u0643\u064A", "super lig"], wikiBase: "S\xFCper Lig", pageKind: "season", arLabel: "\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u062A\u0631\u0643\u064A" },
  { keys: ["\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0647\u0648\u0644\u0646\u062F\u064A", "eredivisie"], wikiBase: "Eredivisie", pageKind: "season", arLabel: "\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0647\u0648\u0644\u0646\u062F\u064A" },
  { keys: ["\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0628\u0631\u062A\u063A\u0627\u0644\u064A", "primeira liga"], wikiBase: "Primeira Liga", pageKind: "season", arLabel: "\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0628\u0631\u062A\u063A\u0627\u0644\u064A" },
  { keys: ["\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0628\u0631\u0627\u0632\u064A\u0644\u064A"], wikiBase: "Campeonato Brasileiro S\xE9rie A", pageKind: "season", arLabel: "\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0628\u0631\u0627\u0632\u064A\u0644\u064A" },
  { keys: ["\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0627\u0645\u0631\u064A\u0643\u064A", "\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0623\u0645\u0631\u064A\u0643\u064A", "mls", "major league soccer"], wikiBase: "Major League Soccer", pageKind: "year", arLabel: "\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0623\u0645\u0631\u064A\u0643\u064A \u0644\u0643\u0631\u0629 \u0627\u0644\u0642\u062F\u0645" },
  { keys: ["\u0627\u0644\u0641\u0648\u0631\u0645\u0648\u0644\u0627", "formula 1", "formula one", "f1"], wikiBase: "Formula One World Championship", pageKind: "year", arLabel: "\u0628\u0637\u0648\u0644\u0629 \u0627\u0644\u0639\u0627\u0644\u0645 \u0644\u0644\u0641\u0648\u0631\u0645\u0648\u0644\u0627 1" },
  { keys: ["nba", "\u0643\u0631\u0647 \u0627\u0644\u0633\u0644\u0647 \u0627\u0644\u0627\u0645\u0631\u064A\u0643\u064A", "\u0643\u0631\u0629 \u0627\u0644\u0633\u0644\u0629 \u0627\u0644\u0623\u0645\u0631\u064A\u0643\u064A"], wikiBase: "NBA season", pageKind: "season", arLabel: "\u0627\u0644\u062F\u0648\u0631\u064A \u0627\u0644\u0623\u0645\u0631\u064A\u0643\u064A \u0644\u0643\u0631\u0629 \u0627\u0644\u0633\u0644\u0629 NBA" }
];
function liveLatinDigits(s) {
  const map = { "\u0660": "0", "\u0661": "1", "\u0662": "2", "\u0663": "3", "\u0664": "4", "\u0665": "5", "\u0666": "6", "\u0667": "7", "\u0668": "8", "\u0669": "9" };
  return s.replace(/[\u0660-\u0669]/g, (d) => map[d] ?? d);
}
function liveNormalize(s) {
  return liveLatinDigits(s).toLowerCase().replace(/[\u064B-\u065F\u0670]/g, "").replace(/[\u0625\u0623\u0622]/g, "\u0627").replace(/\u0629/g, "\u0647").replace(/\u0649/g, "\u064A").replace(/\s+/g, " ").trim();
}
function liveAskedYear(question) {
  const q = liveLatinDigits(question);
  const season = /\b(19\d{2}|20\d{2})\s*[-/\u2013\u2014]\s*(\d{2,4})\b/.exec(q);
  if (season)
    return { year: Number(season[1]) + 1, seasonStart: Number(season[1]) };
  const years = [...q.matchAll(/\b(1\d{3}|20\d{2})\b/g)].map((m) => Number(m[1])).filter((y) => y <= new Date().getFullYear() + 1);
  return { year: years[0] ?? null, seasonStart: null };
}
async function liveFetchJson(url, timeoutMs = 6000) {
  const controller = new AbortController;
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "EmtehanakAssistant/1.0 (educational platform)" }
    });
    if (!res.ok)
      throw new Error(`http_${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}
function liveStripHtml(html) {
  return html.replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#91;/g, "[").replace(/&#93;/g, "]").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}
function liveParseLeagueTable(html) {
  const tables = html.match(/<table[\s\S]*?<\/table>/g) ?? [];
  for (const table of tables) {
    const rows = (table.match(/<tr[\s\S]*?<\/tr>/g) ?? []).map((r) => [...r.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map((c) => liveStripHtml(c[1] ?? ""))).filter((r) => r.length > 0);
    const header = rows[0] ?? [];
    if ((header.includes("Pts") || header.includes("Points")) && (header.includes("Team") || header.includes("Driver") || header.includes("Constructor"))) {
      const lines = rows.slice(0, 25).map((r) => r.join(" | "));
      if (lines.length >= 3)
        return lines.join(`
`);
    }
  }
  return null;
}
async function liveContextBlock(question, ar) {
  const q = liveNormalize(question);
  if (q.length < 8)
    return "";
  if (/\u0627\u0643\u062A\u0628 (\u0644\u064A )?(\u0642\u0635\u0647|\u0642\u0635\u0629|\u0634\u0639\u0631|\u0642\u0635\u064A\u062F\u0629|\u0646\u0643\u062A\u0629)|\u0627\u062D\u0643\u064A \u0644\u064A \u0646\u0643\u062A\u0629|write (me )?(a )?(story|poem|joke)|\u0631\u0623\u064A\u0643 \u0627\u064A\u0647|\u0627\u064A\u0647 \u0631\u0623\u064A\u0643/.test(q))
    return "";
  const { year, seasonStart } = liveAskedYear(question);
  const league = LIVE_LEAGUES.find((l) => l.keys.some((k) => q.includes(liveNormalize(k)))) ?? null;
  const factual = year !== null || league !== null || /\u062F\u0648\u0631\u064A|\u062A\u0631\u062A\u064A\u0628|\u062C\u062F\u0648\u0644|\u0628\u0637\u0644|\u0645\u062A\u0635\u062F\u0631|\u0645\u0628\u0627\u0631\u0627\u0629|\u0646\u062A\u064A\u062C\u0629|\u0641\u0627\u0632|\u0647\u062F\u0627\u0641|\u0643\u0623\u0633|\u0628\u0637\u0648\u0644\u0629|\u0631\u064A\u0627\u0636\u0629|\u0643\u0631\u0629|\u0641\u0648\u0631\u0645\u0648\u0644\u0627|\u0633\u064A\u0627\u0631\u0629|\u0639\u0631\u0628\u064A\u0629|\u0645\u0648\u0627\u0635\u0641\u0627\u062A|\u0645\u062D\u0631\u0643|\u0627\u0643\u062A\u0634\u0627\u0641|\u0627\u062E\u062A\u0631\u0627\u0639|\u0627\u0643\u062A\u0634\u0641|\u0627\u062E\u062A\u0631\u0639|\u0623\u062D\u062F\u062B|\u0627\u062D\u062F\u062B|\u0627\u0644\u0646\u0647\u0627\u0631\u062F\u0629|\u0627\u0644\u064A\u0648\u0645|\u062F\u0644\u0648\u0642\u062A\u064A|\u0633\u0639\u0631|\u0623\u0633\u0639\u0627\u0631|\u0631\u0626\u064A\u0633|\u0641\u064A\u0644\u0645|\u0645\u0633\u0644\u0633\u0644|league|standings|champion|match|score|car|engine|discovery|invented|latest|news|today|price|president|movie/.test(q) || /^(\u0645\u0627|\u0645\u0627\u0630\u0627|\u0645\u0646|\u0645\u064A\u0646|\u0645\u062A\u0649|\u0627\u0645\u062A\u0649|\u0623\u064A\u0646|\u0627\u064A\u0646|\u0641\u064A\u0646|\u0643\u0645|\u0643\u0627\u0645|\u0647\u0644|\u0644\u064A\u0647|\u0644\u0645\u0627\u0630\u0627|\u0643\u064A\u0641|\u0627\u0632\u0627\u064A|\u0627\u064A\u0647|what|who|when|where|how|which)/.test(q) && q.length >= 14 || /(\u0627\u064A\u0647|\u0643\u0627\u0645|\u0645\u064A\u0646|\u0627\u0645\u062A\u0649|\u0641\u064A\u0646|\u0627\u0632\u0627\u064A|\u0644\u064A\u0647|\u0639\u0627\u0635\u0645\u0647|\u0627\u0643\u0628\u0631|\u0627\u0637\u0648\u0644|\u0627\u0633\u0631\u0639|\u0639\u062F\u062F|\u0646\u0638\u0631\u064A\u0629|\u0645\u0639\u0646\u0649|what|who|when|where|how)/.test(q) && q.length >= 12 || /\u0633\u0646\u0629|\u0639\u0627\u0645|\u062A\u0627\u0631\u064A\u062E|\u062D\u062F\u062B|\u0645\u0639\u0631\u0643\u0629|\u062D\u0631\u0628|\u062B\u0648\u0631\u0629|history|happened/.test(q);
  if (!factual)
    return "";
  const dateLabel = new Date().toLocaleDateString(ar ? "ar-EG" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
  const filler = new Set("\u0627\u064A\u0647 \u0645\u064A\u0646 \u0645\u0646 \u0645\u0627 \u0645\u0627\u0630\u0627 \u0645\u062A\u0649 \u0627\u0645\u062A\u0649 \u0627\u064A\u0646 \u0641\u064A\u0646 \u0643\u0645 \u0643\u0627\u0645 \u0647\u0644 \u0644\u064A\u0647 \u0644\u0645\u0627\u0630\u0627 \u0643\u064A\u0641 \u0627\u0632\u0627\u064A \u0643\u0627\u0646 \u0643\u0627\u0646\u062A \u0647\u064A \u0647\u0648 \u062F\u0647 \u062F\u064A \u0627\u0644\u0644\u064A \u0627\u0644\u0630\u064A \u0627\u0644\u062A\u064A \u0641\u064A \u0639\u0644\u0649 \u0639\u0646 \u0627\u0644\u0649 \u0645\u0639 \u0639\u0646\u062F \u062F\u0644\u0648\u0642\u062A\u064A \u0627\u0644\u0646\u0647\u0627\u0631\u062F\u0629 \u0627\u0644\u064A\u0648\u0645 \u0633\u0646\u0629 \u0639\u0627\u0645 \u0642\u0648\u0644\u064A \u0639\u0627\u064A\u0632 \u064A\u0639\u0646\u064A what who when where how why which is are was were the a an in of on at did does do tell me please".split(/\s+/).map((w) => liveNormalize(w)));
  const tokens = liveNormalize(question).replace(/[\u061F?!.,\u060C\u061B:\u00AB\u00BB"()]/g, " ").split(/\s+/).filter((w) => w.length >= 3 && !filler.has(w));
  const clean = tokens.length > 0 ? tokens.join(" ") : question.replace(/[\u061F?]/g, " ").replace(/\s+/g, " ").trim();
  const query = year !== null && !liveLatinDigits(clean).includes(String(year)) ? `${clean} ${year}` : clean;
  const relevant = (text) => {
    const toks = tokens.filter((w) => !/^\d+$/.test(w));
    if (toks.length === 0)
      return true;
    const hay = liveNormalize(text);
    return toks.some((tok) => hay.includes(tok));
  };
  const snippets = [];
  const tableJob = (async () => {
    if (!league)
      return null;
    if (!/\u062A\u0631\u062A\u064A\u0628|\u062C\u062F\u0648\u0644|\u0628\u0637\u0644|\u0645\u062A\u0635\u062F\u0631|\u0647\u0628\u0637|\u0635\u0639\u062F|standings|table|champion|winner|relegated|\u0646\u0642\u0627\u0637/.test(q) && year === null)
      return null;
    const now = new Date;
    let page;
    let seasonLabel;
    let historical = false;
    if (league.pageKind === "year") {
      const y = year ?? now.getFullYear();
      page = `${y} ${league.wikiBase}`;
      seasonLabel = String(y);
      historical = year !== null && year < now.getFullYear();
    } else {
      const start = seasonStart ?? (year !== null ? year - 1 : now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1);
      const endShort = String((start + 1) % 100).padStart(2, "0");
      page = `${start}\u2013${endShort} ${league.wikiBase}`;
      seasonLabel = `${start}\u2013${endShort}`;
      historical = year !== null && year <= now.getFullYear();
    }
    try {
      const body = await liveFetchJson(`https://en.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(page)}&prop=text&format=json&origin=*&disabletoc=1`, 8000);
      const table = liveParseLeagueTable(body.parse?.text?.["*"] ?? "");
      if (!table)
        return null;
      return `[Wikipedia (EN): ${league.arLabel} \u2014 ${historical ? `\u0645\u0648\u0633\u0645 ${seasonLabel} (\u062A\u0627\u0631\u064A\u062E\u064A)` : `\u0645\u0648\u0633\u0645 ${seasonLabel} \u0627\u0644\u062D\u0627\u0644\u064A`}]
\u062C\u062F\u0648\u0644 \u0627\u0644\u062A\u0631\u062A\u064A\u0628 (Pos | Team | Pld | W | D | L | GF | GA | GD | Pts):
${table}`;
    } catch {
      return null;
    }
  })();
  const wikiJob = async (wiki) => {
    try {
      const search = await liveFetchJson(`https://${wiki}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=3&format=json&origin=*`);
      const titles = (search.query?.search ?? []).map((x) => x.title).slice(0, 3);
      if (titles.length === 0)
        return [];
      const extracts = await liveFetchJson(`https://${wiki}.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exintro=1&exlimit=max&titles=${encodeURIComponent(titles.join("|"))}&format=json&origin=*`);
      return Object.values(extracts.query?.pages ?? {}).filter((pg) => (pg.extract ?? "").trim().length >= 60 && relevant(`${pg.title} ${pg.extract ?? ""}`)).slice(0, 2).map((pg) => `[${wiki === "ar" ? "\u0648\u064A\u0643\u064A\u0628\u064A\u062F\u064A\u0627 \u0627\u0644\u0639\u0631\u0628\u064A\u0629" : "Wikipedia (EN)"}: ${pg.title}] ${(pg.extract ?? "").replace(/\s+/g, " ").trim().slice(0, 900)}`);
    } catch {
      return [];
    }
  };
  const ddgJob = (async () => {
    try {
      const body = await liveFetchJson(`https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`, 5000);
      const text = (body.Answer || body.AbstractText || "").trim();
      return text.length >= 30 && relevant(`${body.Heading ?? ""} ${text}`) ? `[DuckDuckGo: ${body.Heading || query}] ${text.slice(0, 700)}` : null;
    } catch {
      return null;
    }
  })();
  const [table, arSnips, enSnips, ddg] = await Promise.all([
    tableJob,
    wikiJob("ar"),
    wikiJob("en"),
    ddgJob
  ]);
  if (table)
    snippets.push(table);
  snippets.push(...arSnips, ...enSnips);
  if (ddg)
    snippets.push(ddg);
  const timeSensitive = !(year !== null && year < new Date().getFullYear()) && (/\u062A\u0631\u062A\u064A\u0628|\u062C\u062F\u0648\u0644|\u0645\u062A\u0635\u062F\u0631|\u0627\u0644\u0646\u0647\u0627\u0631\u062F\u0629|\u0627\u0644\u064A\u0648\u0645|\u062F\u0644\u0648\u0642\u062A\u064A|\u062D\u0627\u0644\u064A|\u0623\u062D\u062F\u062B|\u0627\u062D\u062F\u062B|\u0622\u062E\u0631|\u0633\u0639\u0631|\u0646\u062A\u064A\u062C\u0629|\u0645\u0628\u0627\u0631\u0627\u0629|standings|latest|today|now|current|price|score/.test(q) || league !== null);
  if (snippets.length === 0) {
    return ar ? "\u0645\u0644\u062D\u0648\u0638\u0629: \u062D\u0627\u0648\u0644\u062A \u0623\u062C\u064A\u0628 \u0645\u0639\u0644\u0648\u0645\u0627\u062A \u062D\u064A\u0629 \u0639\u0646 \u0627\u0644\u0633\u0624\u0627\u0644 \u062F\u0647 \u0648\u0627\u0644\u0645\u0635\u0627\u062F\u0631 \u0645\u0631\u062F\u0651\u062A\u0634 \u062F\u0644\u0648\u0642\u062A\u064A. \u062C\u0627\u0648\u0628 \u0628\u0623\u062D\u0633\u0646 \u0645\u0627 \u062A\u0639\u0631\u0641 \u0645\u0646 \u0645\u0639\u0631\u0641\u062A\u0643\u060C \u0648\u0642\u0648\u0644 \u0628\u0635\u0631\u0627\u062D\u0629 \u0625\u0646 \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0629 \u062F\u064A \u0645\u0645\u0643\u0646 \u062A\u0643\u0648\u0646 \u0627\u062A\u063A\u064A\u0631\u062A \u2014 \u0648\u0645\u062A\u062A\u0647\u0631\u0628\u0634 \u0645\u0646 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0623\u0628\u062F\u064B\u0627." : "Note: live sources did not respond for this question. Answer with the best of your knowledge and say honestly that it may have changed \u2014 never deflect.";
  }
  const head = ar ? `\u0645\u0639\u0644\u0648\u0645\u0627\u062A \u062D\u064A\u0629 \u0627\u062A\u062C\u0627\u0628\u062A \u062F\u0644\u0648\u0642\u062A\u064A \u0645\u0646 \u0645\u0635\u0627\u062F\u0631 \u0645\u0648\u062B\u0648\u0642\u0629 (\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u062C\u0644\u0628: ${dateLabel})${year !== null ? ` \u2014 \u0648\u0627\u0644\u0633\u0624\u0627\u0644 \u0639\u0646 \u0633\u0646\u0629 ${year}\u060C \u0641\u0627\u0633\u062A\u062E\u062F\u0645 \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0641\u062A\u0631\u0629 \u062F\u064A \u0628\u0627\u0644\u0630\u0627\u062A \u0648\u0645\u064A\u0651\u0632\u0647\u0627 \u0639\u0646 \u0627\u0644\u0648\u0636\u0639 \u0627\u0644\u062D\u0627\u0644\u064A` : ""}:` : `Live information fetched just now from trusted sources (fetched: ${dateLabel})${year !== null ? ` \u2014 the question is about ${year}, so use that period's data and distinguish it from today` : ""}:`;
  const instruction = ar ? [
    "\u0627\u0633\u062A\u062E\u062F\u0645 \xAB\u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0627\u0644\u062D\u064A\u0629\xBB \u062F\u064A \u0643\u0645\u0635\u062F\u0631\u0643 \u0627\u0644\u0623\u0633\u0627\u0633\u064A \u0644\u0644\u0625\u062C\u0627\u0628\u0629 \u0648\u0631\u062A\u0651\u0628 \u0645\u0646\u0647\u0627 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0628\u0646\u0641\u0633\u0643 (\u0645\u062B\u0644\u0627\u064B \u062C\u062F\u0648\u0644 \u062A\u0631\u062A\u064A\u0628 \u0627\u0644\u062F\u0648\u0631\u064A: \u0627\u0630\u0643\u0631 \u0627\u0644\u0641\u0631\u0642 \u0628\u062A\u0631\u062A\u064A\u0628\u0647\u0627 \u0648\u0646\u0642\u0627\u0637\u0647\u0627).",
    timeSensitive ? `\u0627\u0628\u062F\u0623 \u0625\u062C\u0627\u0628\u062A\u0643 \u0628\u0640\xAB\u062D\u0633\u0628 \u0622\u062E\u0631 \u062A\u062D\u062F\u064A\u062B (${dateLabel})\xBB \u0644\u0623\u0646 \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0629 \u062F\u064A \u0628\u062A\u062A\u063A\u064A\u0631 \u0645\u0639 \u0627\u0644\u0648\u0642\u062A.` : "",
    year !== null ? `\u0627\u0644\u0633\u0624\u0627\u0644 \u0639\u0646 \u0633\u0646\u0629 ${year}: \u062C\u0627\u0648\u0628 \u0628\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0641\u062A\u0631\u0629 \u062F\u064A \u0628\u0627\u0644\u0630\u0627\u062A\u060C \u0648\u0644\u0648 \u0630\u0643\u0631\u062A \u0627\u0644\u0648\u0636\u0639 \u0627\u0644\u062D\u0627\u0644\u064A \u0645\u064A\u0651\u0632\u0647 \u0628\u0648\u0636\u0648\u062D \u0639\u0646 \u0628\u064A\u0627\u0646\u0627\u062A ${year}.` : "",
    "\u0644\u0648 \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0627\u062A \u062F\u064A \u0645\u0634 \u0641\u064A\u0647\u0627 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0643\u0627\u0645\u0644\u0629\u060C \u0643\u0645\u0651\u0644 \u0645\u0646 \u0645\u0639\u0631\u0641\u062A\u0643 \u0648\u0642\u0648\u0644 \u0625\u0646 \u0627\u0644\u062C\u0632\u0621 \u062F\u0647 \u0645\u0646 \u0645\u0639\u0631\u0641\u062A\u0643 \u0627\u0644\u0639\u0627\u0645\u0629 \u0648\u0645\u0645\u0643\u0646 \u064A\u0643\u0648\u0646 \u0627\u062A\u063A\u064A\u0631 \u2014 \u0648\u0645\u062A\u062A\u0647\u0631\u0628\u0634 \u0645\u0646 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0623\u0628\u062F\u064B\u0627."
  ].filter(Boolean).join(`
`) : [
    "Use this live information as your primary source and compose the answer from it yourself (e.g. a league table: name the teams in order with their points).",
    timeSensitive ? `Open with "As of the latest update (${dateLabel})" because this fact changes over time.` : "",
    year !== null ? `The question is about ${year}: answer with that period's data, and clearly distinguish anything current from ${year}.` : "",
    "If this information is incomplete, complete it from your knowledge and say that part is general knowledge and may have changed \u2014 never deflect."
  ].filter(Boolean).join(`
`);
  return [head, ...snippets.slice(0, 5), instruction].join(`
`);
}
async function storeAssistantAnswer(ctx, userId, text) {
  const db = ctx.db();
  const inserted = await db.insert(assistantAnswers).values({ userId, text }).returning({ id: assistantAnswers.id });
  return inserted[0]?.id ?? 0;
}
var SPEECH_FIRST_CHUNK_MAX = 150;
var SPEECH_CHUNK_MAX = 300;
function splitSpeechChunks(text) {
  const clean = text.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
  if (!clean)
    return [];
  const sentences = clean.match(/[^.!\u061F?\u2026]+[.!\u061F?\u2026]*\s*/g) ?? [clean];
  const chunks = [];
  let cur = "";
  const cap = () => chunks.length === 0 ? SPEECH_FIRST_CHUNK_MAX : SPEECH_CHUNK_MAX;
  const push = () => {
    if (cur.trim())
      chunks.push(cur.trim());
    cur = "";
  };
  for (const s of sentences) {
    const sent = s.trim();
    if (!sent)
      continue;
    if (sent.length > cap()) {
      push();
      let rest = sent;
      while (rest.length > cap()) {
        const c = cap();
        const cut = rest.lastIndexOf(" ", c);
        const at = cut > Math.floor(c / 3) ? cut : c;
        chunks.push(rest.slice(0, at).trim());
        rest = rest.slice(at).trim();
      }
      cur = rest;
      continue;
    }
    if (cur && cur.length + 1 + sent.length > cap())
      push();
    cur = cur ? `${cur} ${sent}` : sent;
  }
  push();
  return chunks.slice(0, 24);
}
var QUESTION_LETTERS_AR = ["\u0623\u0644\u0641", "\u0628\u0627\u0621", "\u062C\u064A\u0645", "\u062F\u0627\u0644", "\u0647\u0627\u0621", "\u0648\u0627\u0648"];
var QUESTION_LETTERS_EN = ["A", "B", "C", "D", "E", "F"];
function questionSpeech(q) {
  const all = [q.q, ...q.options].join(" ");
  const arabic = (all.match(/[\u0600-\u06FF]/g) ?? []).length;
  const latin = (all.match(/[A-Za-z\u00C0-\u00FF]/g) ?? []).length;
  const lang = latin > arabic ? "en" : "ar";
  const letters = lang === "ar" ? QUESTION_LETTERS_AR : QUESTION_LETTERS_EN;
  const clean = (s) => s.replace(/\s+/g, " ").trim();
  const choices = q.options.map((o, i) => `${lang === "ar" ? "\u0627\u0644\u0627\u062E\u062A\u064A\u0627\u0631" : "Choice"} ${letters[i] ?? i + 1}: ${clean(o)}`);
  const text = lang === "ar" ? `\u0627\u0644\u0633\u0624\u0627\u0644: ${clean(q.q)}. \u0627\u0644\u0627\u062E\u062A\u064A\u0627\u0631\u0627\u062A: ${choices.join(". ")}.` : `The question: ${clean(q.q)}. The choices: ${choices.join(". ")}.`;
  return { text, lang };
}
function oralSpeech(q, index, kind) {
  const all = [q.q, ...q.options].join(" ");
  const arabic = (all.match(/[\u0600-\u06FF]/g) ?? []).length;
  const latin = (all.match(/[A-Za-z\u00C0-\u00FF]/g) ?? []).length;
  const lang = latin > arabic ? "en" : "ar";
  const clean = (s) => s.replace(/\s+/g, " ").trim();
  const correct = clean(q.options[q.answer] ?? "");
  const why = clean(q.why);
  if (kind === "question") {
    const text = lang === "ar" ? `\u0627\u0644\u0633\u0624\u0627\u0644 \u0631\u0642\u0645 ${index + 1}: ${clean(q.q)}` : `Question ${index + 1}: ${clean(q.q)}`;
    return { text, lang };
  }
  const text = lang === "ar" ? `\u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0635\u062D\u064A\u062D\u0629: ${correct}. ${why}` : `The correct answer: ${correct}. ${why}`;
  return { text, lang };
}
var PRONUNCIATION_SENTENCES = [
  "The library is next to my school.",
  "I read a new book every week.",
  "The teacher asked a difficult question.",
  "We should drink water and eat healthy food.",
  "The Count of Monte Cristo is an exciting story.",
  "She speaks English very well.",
  "Tomorrow we will visit the museum.",
  "Knowledge is more valuable than gold.",
  "He practiced football after school.",
  "The weather is beautiful in spring.",
  "Please open your book to page thirty.",
  "Hard work always leads to success."
];
var RECITATION_TEXTS = [
  "\u0628\u0650\u0633\u0652\u0645\u0650 \u0627\u0644\u0644\u064E\u0651\u0647\u0650 \u0627\u0644\u0631\u064E\u0651\u062D\u0652\u0645\u064E\u0670\u0646\u0650 \u0627\u0644\u0631\u064E\u0651\u062D\u0650\u064A\u0645\u0650 \u0627\u0644\u0652\u062D\u064E\u0645\u0652\u062F\u064F \u0644\u0650\u0644\u064E\u0651\u0647\u0650 \u0631\u064E\u0628\u0650\u0651 \u0627\u0644\u0652\u0639\u064E\u0627\u0644\u064E\u0645\u0650\u064A\u0646\u064E \u0627\u0644\u0631\u064E\u0651\u062D\u0652\u0645\u064E\u0670\u0646\u0650 \u0627\u0644\u0631\u064E\u0651\u062D\u0650\u064A\u0645\u0650 \u0645\u064E\u0627\u0644\u0650\u0643\u0650 \u064A\u064E\u0648\u0652\u0645\u0650 \u0627\u0644\u062F\u0650\u0651\u064A\u0646\u0650 \u0625\u0650\u064A\u064E\u0651\u0627\u0643\u064E \u0646\u064E\u0639\u0652\u0628\u064F\u062F\u064F \u0648\u064E\u0625\u0650\u064A\u064E\u0651\u0627\u0643\u064E \u0646\u064E\u0633\u0652\u062A\u064E\u0639\u0650\u064A\u0646\u064F \u0627\u0647\u0652\u062F\u0650\u0646\u064E\u0627 \u0627\u0644\u0635\u0650\u0651\u0631\u064E\u0627\u0637\u064E \u0627\u0644\u0652\u0645\u064F\u0633\u0652\u062A\u064E\u0642\u0650\u064A\u0645\u064E \u0635\u0650\u0631\u064E\u0627\u0637\u064E \u0627\u0644\u064E\u0651\u0630\u0650\u064A\u0646\u064E \u0623\u064E\u0646\u0652\u0639\u064E\u0645\u0652\u062A\u064E \u0639\u064E\u0644\u064E\u064A\u0652\u0647\u0650\u0645\u0652 \u063A\u064E\u064A\u0652\u0631\u0650 \u0627\u0644\u0652\u0645\u064E\u063A\u0652\u0636\u064F\u0648\u0628\u0650 \u0639\u064E\u0644\u064E\u064A\u0652\u0647\u0650\u0645\u0652 \u0648\u064E\u0644\u064E\u0627 \u0627\u0644\u0636\u064E\u0651\u0627\u0644\u0650\u0651\u064A\u0646\u064E",
  "\u0628\u0650\u0633\u0652\u0645\u0650 \u0627\u0644\u0644\u064E\u0651\u0647\u0650 \u0627\u0644\u0631\u064E\u0651\u062D\u0652\u0645\u064E\u0670\u0646\u0650 \u0627\u0644\u0631\u064E\u0651\u062D\u0650\u064A\u0645\u0650 \u0642\u064F\u0644\u0652 \u0647\u064F\u0648\u064E \u0627\u0644\u0644\u064E\u0651\u0647\u064F \u0623\u064E\u062D\u064E\u062F\u064C \u0627\u0644\u0644\u064E\u0651\u0647\u064F \u0627\u0644\u0635\u064E\u0651\u0645\u064E\u062F\u064F \u0644\u064E\u0645\u0652 \u064A\u064E\u0644\u0650\u062F\u0652 \u0648\u064E\u0644\u064E\u0645\u0652 \u064A\u064F\u0648\u0644\u064E\u062F\u0652 \u0648\u064E\u0644\u064E\u0645\u0652 \u064A\u064E\u0643\u064F\u0646 \u0644\u064E\u0651\u0647\u064F \u0643\u064F\u0641\u064F\u0648\u064B\u0627 \u0623\u064E\u062D\u064E\u062F\u064C",
  "\u0628\u0650\u0633\u0652\u0645\u0650 \u0627\u0644\u0644\u064E\u0651\u0647\u0650 \u0627\u0644\u0631\u064E\u0651\u062D\u0652\u0645\u064E\u0670\u0646\u0650 \u0627\u0644\u0631\u064E\u0651\u062D\u0650\u064A\u0645\u0650 \u0642\u064F\u0644\u0652 \u0623\u064E\u0639\u064F\u0648\u0630\u064F \u0628\u0650\u0631\u064E\u0628\u0650\u0651 \u0627\u0644\u0652\u0641\u064E\u0644\u064E\u0642\u0650 \u0645\u0650\u0646 \u0634\u064E\u0631\u0650\u0651 \u0645\u064E\u0627 \u062E\u064E\u0644\u064E\u0642\u064E \u0648\u064E\u0645\u0650\u0646 \u0634\u064E\u0631\u0650\u0651 \u063A\u064E\u0627\u0633\u0650\u0642\u064D \u0625\u0650\u0630\u064E\u0627 \u0648\u064E\u0642\u064E\u0628\u064E \u0648\u064E\u0645\u0650\u0646 \u0634\u064E\u0631\u0650\u0651 \u0627\u0644\u0646\u064E\u0651\u0641\u064E\u0651\u0627\u062B\u064E\u0627\u062A\u0650 \u0641\u0650\u064A \u0627\u0644\u0652\u0639\u064F\u0642\u064E\u062F\u0650 \u0648\u064E\u0645\u0650\u0646 \u0634\u064E\u0631\u0650\u0651 \u062D\u064E\u0627\u0633\u0650\u062F\u064D \u0625\u0650\u0630\u064E\u0627 \u062D\u064E\u0633\u064E\u062F\u064E",
  "\u0628\u0650\u0633\u0652\u0645\u0650 \u0627\u0644\u0644\u064E\u0651\u0647\u0650 \u0627\u0644\u0631\u064E\u0651\u062D\u0652\u0645\u064E\u0670\u0646\u0650 \u0627\u0644\u0631\u064E\u0651\u062D\u0650\u064A\u0645\u0650 \u0642\u064F\u0644\u0652 \u0623\u064E\u0639\u064F\u0648\u0630\u064F \u0628\u0650\u0631\u064E\u0628\u0650\u0651 \u0627\u0644\u0646\u064E\u0651\u0627\u0633\u0650 \u0645\u064E\u0644\u0650\u0643\u0650 \u0627\u0644\u0646\u064E\u0651\u0627\u0633\u0650 \u0625\u0650\u0644\u064E\u0670\u0647\u0650 \u0627\u0644\u0646\u064E\u0651\u0627\u0633\u0650 \u0645\u0650\u0646 \u0634\u064E\u0631\u0650\u0651 \u0627\u0644\u0652\u0648\u064E\u0633\u0652\u0648\u064E\u0627\u0633\u0650 \u0627\u0644\u0652\u062E\u064E\u0646\u064E\u0651\u0627\u0633\u0650 \u0627\u0644\u064E\u0651\u0630\u0650\u064A \u064A\u064F\u0648\u064E\u0633\u0652\u0648\u0650\u0633\u064F \u0641\u0650\u064A \u0635\u064F\u062F\u064F\u0648\u0631\u0650 \u0627\u0644\u0646\u064E\u0651\u0627\u0633\u0650 \u0645\u0650\u0646\u064E \u0627\u0644\u0652\u062C\u0650\u0646\u064E\u0651\u0629\u0650 \u0648\u064E\u0627\u0644\u0646\u064E\u0651\u0627\u0633\u0650",
  "\u0628\u0650\u0633\u0652\u0645\u0650 \u0627\u0644\u0644\u064E\u0651\u0647\u0650 \u0627\u0644\u0631\u064E\u0651\u062D\u0652\u0645\u064E\u0670\u0646\u0650 \u0627\u0644\u0631\u064E\u0651\u062D\u0650\u064A\u0645\u0650 \u0625\u0650\u0646\u064E\u0651\u0627 \u0623\u064E\u0639\u0652\u0637\u064E\u064A\u0652\u0646\u064E\u0627\u0643\u064E \u0627\u0644\u0652\u0643\u064E\u0648\u0652\u062B\u064E\u0631\u064E \u0641\u064E\u0635\u064E\u0644\u0650\u0651 \u0644\u0650\u0631\u064E\u0628\u0650\u0651\u0643\u064E \u0648\u064E\u0627\u0646\u0652\u062D\u064E\u0631\u0652 \u0625\u0650\u0646\u064E\u0651 \u0634\u064E\u0627\u0646\u0650\u0626\u064E\u0643\u064E \u0647\u064F\u0648\u064E \u0627\u0644\u0652\u0623\u064E\u0628\u0652\u062A\u064E\u0631\u064F",
  "\u0628\u0650\u0633\u0652\u0645\u0650 \u0627\u0644\u0644\u064E\u0651\u0647\u0650 \u0627\u0644\u0631\u064E\u0651\u062D\u0652\u0645\u064E\u0670\u0646\u0650 \u0627\u0644\u0631\u064E\u0651\u062D\u0650\u064A\u0645\u0650 \u0648\u064E\u0627\u0644\u0652\u0639\u064E\u0635\u0652\u0631\u0650 \u0625\u0650\u0646\u064E\u0651 \u0627\u0644\u0652\u0625\u0650\u0646\u0633\u064E\u0627\u0646\u064E \u0644\u064E\u0641\u0650\u064A \u062E\u064F\u0633\u0652\u0631\u064D \u0625\u0650\u0644\u064E\u0651\u0627 \u0627\u0644\u064E\u0651\u0630\u0650\u064A\u0646\u064E \u0622\u0645\u064E\u0646\u064F\u0648\u0627 \u0648\u064E\u0639\u064E\u0645\u0650\u0644\u064F\u0648\u0627 \u0627\u0644\u0635\u064E\u0651\u0627\u0644\u0650\u062D\u064E\u0627\u062A\u0650 \u0648\u064E\u062A\u064E\u0648\u064E\u0627\u0635\u064E\u0648\u0652\u0627 \u0628\u0650\u0627\u0644\u0652\u062D\u064E\u0642\u0650\u0651 \u0648\u064E\u062A\u064E\u0648\u064E\u0627\u0635\u064E\u0648\u0652\u0627 \u0628\u0650\u0627\u0644\u0635\u064E\u0651\u0628\u0652\u0631\u0650",
  "\u0628\u0650\u0633\u0652\u0645\u0650 \u0627\u0644\u0644\u064E\u0651\u0647\u0650 \u0627\u0644\u0631\u064E\u0651\u062D\u0652\u0645\u064E\u0670\u0646\u0650 \u0627\u0644\u0631\u064E\u0651\u062D\u0650\u064A\u0645\u0650 \u0625\u0650\u0630\u064E\u0627 \u062C\u064E\u0627\u0621\u064E \u0646\u064E\u0635\u0652\u0631\u064F \u0627\u0644\u0644\u064E\u0651\u0647\u0650 \u0648\u064E\u0627\u0644\u0652\u0641\u064E\u062A\u0652\u062D\u064F \u0648\u064E\u0631\u064E\u0623\u064E\u064A\u0652\u062A\u064E \u0627\u0644\u0646\u064E\u0651\u0627\u0633\u064E \u064A\u064E\u062F\u0652\u062E\u064F\u0644\u064F\u0648\u0646\u064E \u0641\u0650\u064A \u062F\u0650\u064A\u0646\u0650 \u0627\u0644\u0644\u064E\u0651\u0647\u0650 \u0623\u064E\u0641\u0652\u0648\u064E\u0627\u062C\u064B\u0627 \u0641\u064E\u0633\u064E\u0628\u0650\u0651\u062D\u0652 \u0628\u0650\u062D\u064E\u0645\u0652\u062F\u0650 \u0631\u064E\u0628\u0650\u0651\u0643\u064E \u0648\u064E\u0627\u0633\u0652\u062A\u064E\u063A\u0652\u0641\u0650\u0631\u0652\u0647\u064F \u0625\u0650\u0646\u064E\u0651\u0647\u064F \u0643\u064E\u0627\u0646\u064E \u062A\u064E\u0648\u064E\u0651\u0627\u0628\u064B\u0627",
  "\u0628\u0650\u0633\u0652\u0645\u0650 \u0627\u0644\u0644\u064E\u0651\u0647\u0650 \u0627\u0644\u0631\u064E\u0651\u062D\u0652\u0645\u064E\u0670\u0646\u0650 \u0627\u0644\u0631\u064E\u0651\u062D\u0650\u064A\u0645\u0650 \u0623\u064E\u0644\u064E\u0645\u0652 \u062A\u064E\u0631\u064E \u0643\u064E\u064A\u0652\u0641\u064E \u0641\u064E\u0639\u064E\u0644\u064E \u0631\u064E\u0628\u064F\u0651\u0643\u064E \u0628\u0650\u0623\u064E\u0635\u0652\u062D\u064E\u0627\u0628\u0650 \u0627\u0644\u0652\u0641\u0650\u064A\u0644\u0650 \u0623\u064E\u0644\u064E\u0645\u0652 \u064A\u064E\u062C\u0652\u0639\u064E\u0644\u0652 \u0643\u064E\u064A\u0652\u062F\u064E\u0647\u064F\u0645\u0652 \u0641\u0650\u064A \u062A\u064E\u0636\u0652\u0644\u0650\u064A\u0644\u064D \u0648\u064E\u0623\u064E\u0631\u0652\u0633\u064E\u0644\u064E \u0639\u064E\u0644\u064E\u064A\u0652\u0647\u0650\u0645\u0652 \u0637\u064E\u064A\u0652\u0631\u064B\u0627 \u0623\u064E\u0628\u064E\u0627\u0628\u0650\u064A\u0644\u064E \u062A\u064E\u0631\u0652\u0645\u0650\u064A\u0647\u0650\u0645 \u0628\u0650\u062D\u0650\u062C\u064E\u0627\u0631\u064E\u0629\u064D \u0645\u0650\u0651\u0646 \u0633\u0650\u062C\u0650\u0651\u064A\u0644\u064D \u0641\u064E\u062C\u064E\u0639\u064E\u0644\u064E\u0647\u064F\u0645\u0652 \u0643\u064E\u0639\u064E\u0635\u0652\u0641\u064D \u0645\u064E\u0651\u0623\u0652\u0643\u064F\u0648\u0644\u064D",
  "\u0628\u0650\u0633\u0652\u0645\u0650 \u0627\u0644\u0644\u064E\u0651\u0647\u0650 \u0627\u0644\u0631\u064E\u0651\u062D\u0652\u0645\u064E\u0670\u0646\u0650 \u0627\u0644\u0631\u064E\u0651\u062D\u0650\u064A\u0645\u0650 \u0644\u0650\u0625\u0650\u064A\u0644\u064E\u0627\u0641\u0650 \u0642\u064F\u0631\u064E\u064A\u0652\u0634\u064D \u0625\u0650\u064A\u0644\u064E\u0627\u0641\u0650\u0647\u0650\u0645\u0652 \u0631\u0650\u062D\u0652\u0644\u064E\u0629\u064E \u0627\u0644\u0634\u0650\u0651\u062A\u064E\u0627\u0621\u0650 \u0648\u064E\u0627\u0644\u0635\u064E\u0651\u064A\u0652\u0641\u0650 \u0641\u064E\u0644\u0652\u064A\u064E\u0639\u0652\u0628\u064F\u062F\u064F\u0648\u0627 \u0631\u064E\u0628\u064E\u0651 \u0647\u064E\u0670\u0630\u064E\u0627 \u0627\u0644\u0652\u0628\u064E\u064A\u0652\u062A\u0650 \u0627\u0644\u064E\u0651\u0630\u0650\u064A \u0623\u064E\u0637\u0652\u0639\u064E\u0645\u064E\u0647\u064F\u0645 \u0645\u0650\u0651\u0646 \u062C\u064F\u0648\u0639\u064D \u0648\u064E\u0622\u0645\u064E\u0646\u064E\u0647\u064F\u0645 \u0645\u0650\u0651\u0646\u0652 \u062E\u064E\u0648\u0652\u0641\u064D",
  "\u0628\u0650\u0633\u0652\u0645\u0650 \u0627\u0644\u0644\u064E\u0651\u0647\u0650 \u0627\u0644\u0631\u064E\u0651\u062D\u0652\u0645\u064E\u0670\u0646\u0650 \u0627\u0644\u0631\u064E\u0651\u062D\u0650\u064A\u0645\u0650 \u0642\u064F\u0644\u0652 \u064A\u064E\u0627 \u0623\u064E\u064A\u064F\u0651\u0647\u064E\u0627 \u0627\u0644\u0652\u0643\u064E\u0627\u0641\u0650\u0631\u064F\u0648\u0646\u064E \u0644\u064E\u0627 \u0623\u064E\u0639\u0652\u0628\u064F\u062F\u064F \u0645\u064E\u0627 \u062A\u064E\u0639\u0652\u0628\u064F\u062F\u064F\u0648\u0646\u064E \u0648\u064E\u0644\u064E\u0627 \u0623\u064E\u0646\u062A\u064F\u0645\u0652 \u0639\u064E\u0627\u0628\u0650\u062F\u064F\u0648\u0646\u064E \u0645\u064E\u0627 \u0623\u064E\u0639\u0652\u0628\u064F\u062F\u064F \u0648\u064E\u0644\u064E\u0627 \u0623\u064E\u0646\u064E\u0627 \u0639\u064E\u0627\u0628\u0650\u062F\u064C \u0645\u064E\u0651\u0627 \u0639\u064E\u0628\u064E\u062F\u062A\u064F\u0651\u0645\u0652 \u0648\u064E\u0644\u064E\u0627 \u0623\u064E\u0646\u062A\u064F\u0645\u0652 \u0639\u064E\u0627\u0628\u0650\u062F\u064F\u0648\u0646\u064E \u0645\u064E\u0627 \u0623\u064E\u0639\u0652\u0628\u064F\u062F\u064F \u0644\u064E\u0643\u064F\u0645\u0652 \u062F\u0650\u064A\u0646\u064F\u0643\u064F\u0645\u0652 \u0648\u064E\u0644\u0650\u064A\u064E \u062F\u0650\u064A\u0646\u0650"
];
var QURAN_RANGE_MAX = 40;
var STUDY_ROOM_QUESTION_COUNT = 10;
var STUDY_ROOM_MAX_MEMBERS = 8;
var STUDY_ROOM_TIME_CAP_MS = 30 * 60 * 1000;
var STUDY_ROOM_WAITING_CAP_MS = 60 * 60 * 1000;
async function makeStudyRoomCode(ctx) {
  const db = ctx.db();
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  for (let attempt = 0;attempt < 12; attempt++) {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    const code = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
    const existing = await db.select({ id: studyRooms.id }).from(studyRooms).where(eq(studyRooms.code, code)).limit(1);
    if (!existing[0])
      return code;
  }
  return randomHex(4).toUpperCase();
}
async function awardStudyRoomPoints(ctx, room) {
  if (room.status !== "finished")
    return;
  const db = ctx.db();
  const members = await db.select().from(studyRoomMembers).where(eq(studyRoomMembers.roomId, room.id));
  const localDate = (room.finishedAt ?? new Date).toISOString().slice(0, 10);
  const durationSec = room.startedAt && room.finishedAt ? Math.max(0, Math.round((room.finishedAt.getTime() - room.startedAt.getTime()) / 1000)) : 0;
  for (const m of members) {
    if (m.correct <= 0)
      continue;
    const player = await userRowById(ctx, m.userId);
    if (!player)
      continue;
    await insertMatchPointsRow(ctx, player, {
      gameType: "studyroom",
      points: m.correct,
      outcome: "win",
      bankId: room.bankId,
      stage: room.stage,
      grade: room.grade,
      subject: room.subject,
      durationSec,
      localDate,
      ref: `studyroom:${room.id}`
    });
  }
}
async function finishStudyRoomIfDone(ctx, room) {
  const db = ctx.db();
  if (room.status === "waiting") {
    if (Date.now() - room.createdAt.getTime() > STUDY_ROOM_WAITING_CAP_MS) {
      await db.update(studyRooms).set({ status: "cancelled" }).where(eq(studyRooms.id, room.id));
      const rows = await db.select().from(studyRooms).where(eq(studyRooms.id, room.id)).limit(1);
      return rows[0] ?? { ...room, status: "cancelled" };
    }
    return room;
  }
  if (room.status !== "active")
    return room;
  const members = await db.select().from(studyRoomMembers).where(eq(studyRoomMembers.roomId, room.id));
  const allDone = members.length > 0 && members.every((m) => m.answered >= STUDY_ROOM_QUESTION_COUNT);
  const capped = room.startedAt !== null && Date.now() - room.startedAt.getTime() > STUDY_ROOM_TIME_CAP_MS;
  if (!allDone && !capped)
    return room;
  const finishedAt = new Date;
  await db.update(studyRooms).set({ status: "finished", finishedAt }).where(eq(studyRooms.id, room.id));
  const rows = await db.select().from(studyRooms).where(eq(studyRooms.id, room.id)).limit(1);
  const finished = rows[0] ?? { ...room, status: "finished", finishedAt };
  await awardStudyRoomPoints(ctx, finished);
  return finished;
}
var studyRoomMemberSchema = object({
  userId: number2(),
  name: string2(),
  avatarPreset: string2().nullable(),
  score: number2(),
  correct: number2(),
  answered: number2(),
  finished: boolean2(),
  isHost: boolean2(),
  isMe: boolean2()
});
var studyRoomStateSchema = object({
  id: number2(),
  code: string2(),
  bankId: string2(),
  stage: string2(),
  grade: string2(),
  subject: string2(),
  topic: string2().nullable(),
  status: _enum(["waiting", "active", "finished", "cancelled"]),
  isHost: boolean2(),
  members: array(studyRoomMemberSchema),
  memberCount: number2(),
  maxMembers: number2(),
  totalAnswered: number2(),
  totalCorrect: number2(),
  questions: array(object({ q: string2(), options: array(string2()) })),
  explanations: array(string2()),
  myAnswers: array(object({
    qIndex: number2(),
    chosen: number2(),
    correct: boolean2(),
    points: number2(),
    correctAnswer: number2()
  })),
  myPoints: number2().nullable(),
  questionCount: number2(),
  createdAt: string2(),
  startedAt: string2().nullable(),
  finishedAt: string2().nullable()
});
async function toStudyRoomState(ctx, roomIn, me) {
  const db = ctx.db();
  const room = await finishStudyRoomIfDone(ctx, roomIn);
  const memberRows = await db.select().from(studyRoomMembers).where(eq(studyRoomMembers.roomId, room.id)).orderBy(asc(studyRoomMembers.id));
  const userRows = await db.select({ id: users.id, name: users.name, avatarPreset: users.avatarPreset }).from(users);
  const userOf = new Map(userRows.map((u) => [u.id, u]));
  const members = memberRows.map((m) => ({
    userId: m.userId,
    name: userOf.get(m.userId)?.name ?? "",
    avatarPreset: userOf.get(m.userId)?.avatarPreset ?? null,
    score: m.score,
    correct: m.correct,
    answered: m.answered,
    finished: m.answered >= STUDY_ROOM_QUESTION_COUNT,
    isHost: m.userId === room.hostUserId,
    isMe: m.userId === me.id
  }));
  const myAnswerRows = await db.select().from(studyRoomAnswers).where(and(eq(studyRoomAnswers.roomId, room.id), eq(studyRoomAnswers.userId, me.id)));
  let questions = [];
  let explanations = [];
  let myAnswers = [];
  if (room.status === "active" || room.status === "finished") {
    const sampled = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
      bankId: room.bankId,
      count: STUDY_ROOM_QUESTION_COUNT,
      seed: room.seed,
      ...room.topic ? { topic: room.topic } : {}
    });
    questions = sampled.questions.map((q) => ({ q: q.q, options: q.options }));
    explanations = sampled.questions.map((q) => q.why);
    myAnswers = myAnswerRows.map((a) => ({
      qIndex: a.qIndex,
      chosen: a.chosen,
      correct: a.correct === 1,
      points: a.points,
      correctAnswer: sampled.questions[a.qIndex]?.answer ?? -1
    })).sort((a, b) => a.qIndex - b.qIndex);
  }
  return {
    id: room.id,
    code: room.code,
    bankId: room.bankId,
    stage: room.stage,
    grade: room.grade,
    subject: room.subject,
    topic: room.topic,
    status: room.status,
    isHost: room.hostUserId === me.id,
    members,
    memberCount: members.length,
    maxMembers: STUDY_ROOM_MAX_MEMBERS,
    totalAnswered: members.reduce((s, m) => s + m.answered, 0),
    totalCorrect: members.reduce((s, m) => s + m.correct, 0),
    questions,
    explanations,
    myAnswers,
    myPoints: room.status === "finished" ? await matchPointsFor(ctx, me.id, `studyroom:${room.id}`) : null,
    questionCount: STUDY_ROOM_QUESTION_COUNT,
    createdAt: room.createdAt.toISOString(),
    startedAt: room.startedAt ? room.startedAt.toISOString() : null,
    finishedAt: room.finishedAt ? room.finishedAt.toISOString() : null
  };
}
var EXAM_CHALLENGE_QUESTION_COUNT = 10;
var EXAM_CHALLENGE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
async function finishExamChallengeIfDone(ctx, challenge) {
  if (challenge.status !== "active")
    return challenge;
  const bothDone = challenge.challengerAnswered >= EXAM_CHALLENGE_QUESTION_COUNT && challenge.opponentAnswered >= EXAM_CHALLENGE_QUESTION_COUNT;
  const expired = Date.now() - challenge.createdAt.getTime() > EXAM_CHALLENGE_WINDOW_MS;
  if (!bothDone && !expired)
    return challenge;
  const db = ctx.db();
  const answers = await db.select().from(examChallengeAnswers).where(eq(examChallengeAnswers.challengeId, challenge.id));
  const elapsedOf = (uid) => answers.filter((a) => a.userId === uid).reduce((s, a) => s + a.elapsedMs, 0);
  let winner = null;
  if (challenge.challengerCorrect !== challenge.opponentCorrect) {
    winner = challenge.challengerCorrect > challenge.opponentCorrect ? challenge.challengerUserId : challenge.opponentUserId;
  } else {
    const challengerMs = elapsedOf(challenge.challengerUserId);
    const opponentMs = elapsedOf(challenge.opponentUserId);
    if (challengerMs !== opponentMs)
      winner = challengerMs < opponentMs ? challenge.challengerUserId : challenge.opponentUserId;
  }
  const finishedAt = new Date;
  await db.update(examChallenges).set({ status: "finished", winnerUserId: winner, finishedAt }).where(eq(examChallenges.id, challenge.id));
  const rows = await db.select().from(examChallenges).where(eq(examChallenges.id, challenge.id)).limit(1);
  return rows[0] ?? { ...challenge, status: "finished", winnerUserId: winner, finishedAt };
}
var examChallengePlayerSchema = object({
  userId: number2(),
  name: string2(),
  isAdmin: boolean2(),
  avatarPreset: string2().nullable(),
  correct: number2(),
  answered: number2(),
  totalMs: number2(),
  finished: boolean2()
});
var examChallengeAnswerSchema = object({
  qIndex: number2(),
  chosen: number2(),
  correct: boolean2(),
  correctAnswer: number2()
});
var examChallengeStateSchema = object({
  id: number2(),
  bankId: string2(),
  stage: string2(),
  grade: string2(),
  subject: string2(),
  topic: string2().nullable(),
  status: _enum(["active", "finished", "cancelled", "declined"]),
  isChallenger: boolean2(),
  me: examChallengePlayerSchema,
  friend: examChallengePlayerSchema,
  winner: _enum(["me", "friend", "draw"]).nullable(),
  questions: array(object({ q: string2(), options: array(string2()) })),
  explanations: array(string2()),
  myAnswers: array(examChallengeAnswerSchema),
  friendAnswers: array(examChallengeAnswerSchema),
  questionCount: number2(),
  createdAt: string2(),
  finishedAt: string2().nullable()
});
async function toExamChallengeState(ctx, challengeIn, me) {
  const db = ctx.db();
  const challenge = await finishExamChallengeIfDone(ctx, challengeIn);
  const isChallenger = challenge.challengerUserId === me.id;
  const friendId = isChallenger ? challenge.opponentUserId : challenge.challengerUserId;
  const friendRow = await userRowById(ctx, friendId);
  const answerRows = await db.select().from(examChallengeAnswers).where(eq(examChallengeAnswers.challengeId, challenge.id));
  const totalMsOf = (uid) => answerRows.filter((a) => a.userId === uid).reduce((s, a) => s + a.elapsedMs, 0);
  const playerOf = (row, userId, correct, answered) => ({
    userId,
    name: row?.name ?? "",
    isAdmin: row?.role === "admin",
    avatarPreset: row?.avatarPreset ?? null,
    correct,
    answered,
    totalMs: totalMsOf(userId),
    finished: answered >= EXAM_CHALLENGE_QUESTION_COUNT
  });
  const mePlayer = playerOf(me, me.id, isChallenger ? challenge.challengerCorrect : challenge.opponentCorrect, isChallenger ? challenge.challengerAnswered : challenge.opponentAnswered);
  const friendPlayer = playerOf(friendRow, friendId, isChallenger ? challenge.opponentCorrect : challenge.challengerCorrect, isChallenger ? challenge.opponentAnswered : challenge.challengerAnswered);
  let questions = [];
  let explanations = [];
  let myAnswers = [];
  let friendAnswers = [];
  if (challenge.status === "active" || challenge.status === "finished") {
    const sampled = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
      bankId: challenge.bankId,
      count: EXAM_CHALLENGE_QUESTION_COUNT,
      seed: challenge.seed,
      ...challenge.topic ? { topic: challenge.topic } : {}
    });
    questions = sampled.questions.map((q) => ({ q: q.q, options: q.options }));
    const mine = answerRows.filter((a) => a.userId === me.id);
    const theirs = answerRows.filter((a) => a.userId === friendId);
    myAnswers = mine.map((a) => ({
      qIndex: a.qIndex,
      chosen: a.chosen,
      correct: a.correct === 1,
      correctAnswer: sampled.questions[a.qIndex]?.answer ?? -1
    })).sort((a, b) => a.qIndex - b.qIndex);
    const answeredByMe = new Set(mine.map((a) => a.qIndex));
    explanations = sampled.questions.map((q, i) => challenge.status === "finished" || answeredByMe.has(i) ? q.why : "");
    if (challenge.status === "finished") {
      friendAnswers = theirs.map((a) => ({
        qIndex: a.qIndex,
        chosen: a.chosen,
        correct: a.correct === 1,
        correctAnswer: sampled.questions[a.qIndex]?.answer ?? -1
      })).sort((a, b) => a.qIndex - b.qIndex);
    }
  }
  return {
    id: challenge.id,
    bankId: challenge.bankId,
    stage: challenge.stage,
    grade: challenge.grade,
    subject: challenge.subject,
    topic: challenge.topic,
    status: challenge.status,
    isChallenger,
    me: mePlayer,
    friend: friendPlayer,
    winner: challenge.status !== "finished" ? null : challenge.winnerUserId === null ? "draw" : challenge.winnerUserId === me.id ? "me" : "friend",
    questions,
    explanations,
    myAnswers,
    friendAnswers,
    questionCount: EXAM_CHALLENGE_QUESTION_COUNT,
    createdAt: challenge.createdAt.toISOString(),
    finishedAt: challenge.finishedAt ? challenge.finishedAt.toISOString() : null
  };
}
var Actions = {
  startExam: defineAction({
    description: "Samples N questions from one subject bank (grade-subject id like prim1-math) with a seed, lazy-loading that bank only. Requires a signed-in account \u2014 the platform is not open to guests. With `topic` set, the sample comes only from that topic's questions (a topic quiz); without it, the sample spans the whole bank (a comprehensive exam).",
    request: object({
      token: tokenField,
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      count: number2().int().min(5).max(200),
      seed: number2().int().min(0),
      topic: string2().min(1).max(120).optional()
    }),
    response: object({
      bankId: string2(),
      total: number2().int(),
      questions: array(questionSchema)
    }),
    privileged: [PrivilegedContracts.sampleBank],
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const result = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
        bankId: args.bankId,
        count: args.count,
        seed: args.seed,
        topic: args.topic
      });
      return { bankId: args.bankId, total: result.total, questions: result.questions };
    }
  }),
  getBankTopics: defineAction({
    description: "Returns the topics one subject bank's 1,000 questions are organized into, each with its question count, plus the bank total. Topics come from the bank's own labels where it carries them (unit field, cited book chapter/unit/theme, prep3 training/tag labels); banks without labels are divided by per-bank keyword rules over each question and its own explanation, so a topic's count covers the questions confidently assigned to it. Every bank also supports a comprehensive exam over all its questions.",
    request: object({
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/)
    }),
    response: object({
      bankId: string2(),
      total: number2().int(),
      topics: array(object({ name: string2(), count: number2().int() }))
    }),
    privileged: [PrivilegedContracts.bankTopics],
    async handler(ctx, args) {
      const result = await ctx.executePrivileged(PrivilegedContracts.bankTopics, { bankId: args.bankId });
      return { bankId: args.bankId, total: result.total, topics: result.topics };
    }
  }),
  getBankUnits: defineAction({
    description: "Returns the curriculum units covered by one subject bank (unit names with question counts), for the Curricula section's plan view.",
    request: object({
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/)
    }),
    response: object({
      bankId: string2(),
      total: number2().int(),
      units: array(object({ name: string2(), count: number2().int() }))
    }),
    privileged: [PrivilegedContracts.bankUnits],
    async handler(ctx, args) {
      const result = await ctx.executePrivileged(PrivilegedContracts.bankUnits, { bankId: args.bankId });
      return { bankId: args.bankId, total: result.total, units: result.units };
    }
  }),
  voiceSearch: defineAction({
    description: "Unified voice/text search: matches a short query (what the student said into the microphone, or typed) against the lesson (topic) names and question texts of one grade's subject banks, returning scored lesson matches and question matches the client navigates to directly. Signed-in accounts only.",
    request: object({
      token: string2().min(1).max(200),
      bankIds: array(string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/)).min(1).max(16),
      query: string2().trim().min(2).max(200)
    }),
    response: object({
      topics: array(object({
        bankId: string2(),
        name: string2(),
        count: number2().int(),
        score: number2().int()
      })),
      questions: array(object({
        bankId: string2(),
        q: string2(),
        options: array(string2()),
        answer: number2().int(),
        why: string2(),
        topic: string2().nullable()
      }))
    }),
    privileged: [PrivilegedContracts.searchBanks],
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const result = await ctx.executePrivileged(PrivilegedContracts.searchBanks, {
        bankIds: args.bankIds,
        query: args.query
      });
      return { topics: result.topics, questions: result.questions };
    }
  }),
  register: defineAction({
    description: "Creates a new account (student, parent or teacher) with a salted-hash password, then requires a one-time verification code before any session is issued (security step requested by the owner): the response has requiresVerification=true with the code channel \u2014 an 8-digit code emailed via Supabase for linked email accounts (plus a local 6-digit backup code), or the platform's own 6-digit code shown on screen for phone/unlinked accounts. The client finishes with verifyLoginCode, which issues the session and claims any pre-account guest progress. Weak passwords (under 8 chars, no letter/digit mix, a single repeated character like 00000000, or a well-known weak password) are rejected with error 'weak_password'. For email accounts it also creates the Supabase Auth user (best effort) and links its permanent UUID to the account. That mirror signup passes the public site URL as its redirect target, so the 'Confirm your email' link email it triggers can never land on the old localhost/404 address (the owner's 2026-12-05 registration complaint); the account is verified by the emailed code, never by that link \u2014 and the GitHub Pages edition's registration does not call signup at all, so no confirmation-link email is sent there.",
    privileged: [PrivilegedContracts.supabaseSignUp, PrivilegedContracts.supabaseSyncProfile, PrivilegedContracts.supabaseSendOtp],
    request: object({
      name: string2().trim().min(2).max(60),
      identifier: string2().trim().min(3).max(120),
      password: string2().min(1).max(72),
      role: _enum(["student", "parent", "teacher"]),
      stage: _enum(["prim", "prep", "sec"]).nullable().optional(),
      grade: string2().regex(/^(prim|prep|sec)[1-6]$/).nullable().optional(),
      remember: boolean2().default(true)
    }),
    response: authResultSchema,
    async handler(ctx, args) {
      const ident = normalizeIdentifier(args.identifier);
      if (!ident)
        return authFail("invalid_identifier");
      if (passwordIsWeak(args.password))
        return authFail("weak_password");
      if (args.role === "student" && (!args.stage || !args.grade))
        return authFail("missing_grade");
      if (args.grade && args.stage && !args.grade.startsWith(args.stage))
        return authFail("missing_grade");
      const db = ctx.db();
      const existing = await db.select().from(users).where(eq(users.identifier, ident.identifier)).limit(1);
      if (existing[0]) {
        if (existing[0].bannedAt)
          return authFail("account_banned");
        return authFail("identifier_taken");
      }
      const salt = randomHex(16);
      const passwordHash = await pbkdf2Hex(args.password, salt);
      const linkCode = await makeLinkCode(ctx);
      const inserted = await db.insert(users).values({
        accountId: randomUuid(),
        name: args.name,
        identifier: ident.identifier,
        identifierType: ident.type,
        passwordHash,
        passwordSalt: salt,
        role: args.role,
        stage: args.role === "student" ? args.stage ?? null : null,
        grade: args.role === "student" ? args.grade ?? null : null,
        linkCode
      }).returning();
      const user = inserted[0];
      if (!user)
        return authFail("server_error");
      let finalUser = user;
      if (ident.type === "email") {
        try {
          const sb = await ctx.executePrivileged(PrivilegedContracts.supabaseSignUp, {
            email: ident.identifier,
            password: args.password
          });
          if (sb.ok && sb.supabaseUserId) {
            finalUser = await linkSupabaseAccount(ctx, user, sb.supabaseUserId);
            await syncSupabaseProfile(ctx, finalUser);
          }
        } catch {}
      }
      const verification = await issueVerificationCode(ctx, finalUser);
      ctx.invalidateQueries();
      return authPending(finalUser, verification);
    }
  }),
  login: defineAction({
    description: "Verifies email/phone + password and issues the session IMMEDIATELY on a correct password (one-step sign-in, owner's final decision 2026-12-04: the mandatory emailed-code step that used to follow the password check was the wall that kept him out of his own platform \u2014 the code send runs through the project's SMTP, which is currently failing, so the emailed code never arrived and sign-in could not complete at all; the GitHub Pages edition had already dropped the step for the same reason). A banned account is refused right after the password check with error 'account_banned' \u2014 no session is issued. On success the response is the full session result (token + user) and any pre-account guest progress is claimed. For an email account not yet linked to Supabase, a successful password is also tried against Supabase Auth (best effort) so the account picks up its permanent Supabase UUID. Signing in WITH a one-time code instead of a password remains available as its own path (requestLoginCode / verifyLoginCode), and registration still verifies new accounts with a code before their first session.",
    privileged: [PrivilegedContracts.supabasePasswordSignIn, PrivilegedContracts.supabaseSyncProfile],
    request: object({
      identifier: string2().trim().min(3).max(120),
      password: string2().min(1).max(72),
      remember: boolean2().default(true)
    }),
    response: authResultSchema,
    async handler(ctx, args) {
      const ident = normalizeIdentifier(args.identifier);
      if (!ident)
        return authFail("invalid_credentials");
      const db = ctx.db();
      const rows = await db.select().from(users).where(eq(users.identifier, ident.identifier)).limit(1);
      const user = rows[0];
      if (!user)
        return authFail("invalid_credentials");
      const hash = await pbkdf2Hex(args.password, user.passwordSalt);
      if (hash !== user.passwordHash)
        return authFail("invalid_credentials");
      if (user.bannedAt)
        return authFail("account_banned");
      const stableUser = await withStableAccountId(ctx, user);
      let finalUser = stableUser;
      if (ident.type === "email" && !stableUser.supabaseId) {
        try {
          const sb = await ctx.executePrivileged(PrivilegedContracts.supabasePasswordSignIn, {
            email: ident.identifier,
            password: args.password
          });
          if (sb.ok && sb.supabaseUserId) {
            finalUser = await linkSupabaseAccount(ctx, stableUser, sb.supabaseUserId);
            await syncSupabaseProfile(ctx, finalUser);
          }
        } catch {}
      }
      const claimed = await claimLegacyAttempts(ctx, finalUser.id);
      const token = await createSession(ctx, finalUser.id, args.remember);
      ctx.invalidateQueries();
      return authSuccess(token, finalUser, claimed);
    }
  }),
  getMe: defineAction({
    description: "Returns the account profile for a session token, or a null user when the token is missing/expired. Also returns the account's rank info (tier from all-time game points + 2 per correct exam answer) for the rank badge shown beside the name.",
    request: object({ token: tokenField }),
    response: object({ user: publicUserSchema.nullable(), rank: rankInfoSchema.nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { user: null, rank: null };
      const stableUser = await withStableAccountId(ctx, user);
      return {
        user: await toPublicUserWithAvatar(ctx, stableUser),
        rank: await rankInfoFor(ctx, stableUser.id)
      };
    }
  }),
  getSupabaseStatus: defineAction({
    description: "Reports the live Supabase connection state (Auth reachable, data tables reachable) and whether the signed-in account is linked to a Supabase UUID, for the Settings screen.",
    request: object({ token: tokenField }),
    response: supabaseStatusResponse,
    privileged: [PrivilegedContracts.supabaseStatus],
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      let authOk = false;
      let tablesOk = false;
      let error = "supabase_unreachable";
      try {
        const status = await ctx.executePrivileged(PrivilegedContracts.supabaseStatus, {});
        authOk = status.authOk;
        tablesOk = status.tablesOk;
        error = status.error;
      } catch {}
      return {
        configured: true,
        authOk,
        tablesOk,
        error,
        linked: Boolean(user?.supabaseId),
        supabaseId: user?.supabaseId ?? null
      };
    }
  }),
  logout: defineAction({
    description: "Ends the session for the given token (sign out).",
    request: object({ token: tokenField }),
    response: okResponse,
    async handler(ctx, args) {
      if (args.token) {
        const db = ctx.db();
        await db.delete(sessions).where(eq(sessions.token, args.token));
      }
      return { ok: true };
    }
  }),
  updateProfile: defineAction({
    description: "Updates the signed-in account's name and (for students) stage and grade, and mirrors the profile to Supabase when the account is linked.",
    privileged: [PrivilegedContracts.supabaseSyncProfile],
    request: object({
      token: string2().min(10).max(120),
      name: string2().trim().min(2).max(60),
      stage: _enum(["prim", "prep", "sec"]).nullable().optional(),
      grade: string2().regex(/^(prim|prep|sec)[1-6]$/).nullable().optional()
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), user: publicUserSchema.nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", user: null };
      if (args.grade && args.stage && !args.grade.startsWith(args.stage)) {
        return { ok: false, error: "missing_grade", user: null };
      }
      const db = ctx.db();
      const patch = { name: args.name };
      if (user.role === "student") {
        patch.stage = args.stage ?? user.stage;
        patch.grade = args.grade ?? user.grade;
      }
      await db.update(users).set(patch).where(eq(users.id, user.id));
      const rows = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
      if (rows[0])
        await syncSupabaseProfile(ctx, rows[0]);
      ctx.invalidateQueries();
      return { ok: true, error: null, user: rows[0] ? await toPublicUserWithAvatar(ctx, rows[0]) : null };
    }
  }),
  updateAvatar: defineAction({
    description: "Changes the signed-in account's profile picture to one of the built-in avatar choices (owl / fox / panda / lion / cat / rabbit / penguin / koala), back to a previously uploaded gallery photo ('custom' \u2014 error 'no_custom_photo' when the account never uploaded one), or to the default name-initial look (null). The choice is stored on the account, so it follows the user across devices and refreshes.",
    request: object({
      token: string2().min(10).max(120),
      preset: _enum([...AVATAR_PRESET_IDS, "custom"]).nullable()
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), user: publicUserSchema.nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", user: null };
      if (args.preset === "custom" && !user.avatarBlobKey) {
        return { ok: false, error: "no_custom_photo", user: null };
      }
      const db = ctx.db();
      await db.update(users).set({ avatarPreset: args.preset }).where(eq(users.id, user.id));
      const rows = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
      ctx.invalidateQueries();
      return { ok: true, error: null, user: rows[0] ? await toPublicUserWithAvatar(ctx, rows[0]) : null };
    }
  }),
  uploadAvatarPhoto: defineAction({
    description: "Stores a profile photo the user picked from their device gallery (sent base64-encoded after client-side downscaling; JPEG/PNG/WebP, at most ~700 KB decoded) as an owned blob and selects it as the account's profile picture (avatarPreset 'custom'). The decoded bytes must carry the declared image type's signature \u2014 anything else is refused with error 'invalid_image' and nothing is stored.",
    request: object({
      token: string2().min(10).max(120),
      mimeType: _enum(["image/jpeg", "image/png", "image/webp"]),
      dataBase64: string2().min(100).max(1e6)
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), user: publicUserSchema.nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", user: null };
      let bytes;
      try {
        const bin = atob(args.dataBase64);
        bytes = new Uint8Array(bin.length);
        for (let i = 0;i < bin.length; i++)
          bytes[i] = bin.charCodeAt(i);
      } catch {
        return { ok: false, error: "invalid_image", user: null };
      }
      if (bytes.length < 100 || bytes.length > 750000 || !imageSignatureMatches(bytes, args.mimeType)) {
        return { ok: false, error: "invalid_image", user: null };
      }
      const key = `avatars/${user.id}-${randomHex(6)}`;
      await ctx.blobs.put(key, bytes, { contentType: args.mimeType });
      const db = ctx.db();
      await db.update(users).set({ avatarPreset: "custom", avatarBlobKey: key }).where(eq(users.id, user.id));
      const rows = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
      ctx.invalidateQueries();
      return { ok: true, error: null, user: rows[0] ? await toPublicUserWithAvatar(ctx, rows[0]) : null };
    }
  }),
  changePassword: defineAction({
    description: "Changes the signed-in account's password after verifying the current one; other sessions are signed out.",
    request: object({
      token: string2().min(10).max(120),
      currentPassword: string2().min(1).max(72),
      newPassword: string2().min(1).max(72)
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized" };
      const currentHash = await pbkdf2Hex(args.currentPassword, user.passwordSalt);
      if (currentHash !== user.passwordHash)
        return { ok: false, error: "wrong_current_password" };
      if (passwordIsWeak(args.newPassword))
        return { ok: false, error: "weak_password" };
      const db = ctx.db();
      const salt = randomHex(16);
      const passwordHash = await pbkdf2Hex(args.newPassword, salt);
      await db.update(users).set({ passwordHash, passwordSalt: salt }).where(eq(users.id, user.id));
      const allSessions = await db.select().from(sessions).where(eq(sessions.userId, user.id));
      for (const s of allSessions) {
        if (s.token !== args.token)
          await db.delete(sessions).where(eq(sessions.token, s.token));
      }
      return { ok: true, error: null };
    }
  }),
  requestPasswordReset: defineAction({
    description: "Starts password recovery for an email/phone identifier: creates a 6-digit code valid for 15 minutes and returns it as the delivery channel (no mail/SMS provider is connected yet). In the GitHub Pages edition the recovery email is sent by Supabase instead (code stays null) and a failed/timed-out send answers ok=false with error 'email_send_failed'.",
    request: object({ identifier: string2().trim().min(3).max(120) }),
    response: object({ ok: boolean2(), error: string2().nullable(), code: string2().nullable(), expiresInMinutes: number2() }),
    async handler(ctx, args) {
      const ident = normalizeIdentifier(args.identifier);
      if (!ident)
        return { ok: true, error: null, code: null, expiresInMinutes: 15 };
      const db = ctx.db();
      const rows = await db.select().from(users).where(eq(users.identifier, ident.identifier)).limit(1);
      const user = rows[0];
      if (!user)
        return { ok: true, error: null, code: null, expiresInMinutes: 15 };
      await db.delete(passwordResets).where(eq(passwordResets.userId, user.id));
      const bytes = new Uint8Array(4);
      crypto.getRandomValues(bytes);
      const num = (bytes[0] << 24 | bytes[1] << 16 | bytes[2] << 8 | bytes[3]) >>> 0;
      const code = String(1e5 + num % 900000);
      await db.insert(passwordResets).values({
        userId: user.id,
        codeHash: await sha256Hex(`${user.id}:${code}`),
        expiresAt: new Date(Date.now() + 15 * 60 * 1000)
      });
      return { ok: true, error: null, code, expiresInMinutes: 15 };
    }
  }),
  resetPassword: defineAction({
    description: "Sets a new password using the 6-digit recovery code; signs out all existing sessions of the account.",
    request: object({
      identifier: string2().trim().min(3).max(120),
      code: string2().trim().regex(/^[0-9]{6}$/),
      newPassword: string2().min(1).max(72)
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const ident = normalizeIdentifier(args.identifier);
      if (!ident)
        return { ok: false, error: "invalid_code" };
      if (passwordIsWeak(args.newPassword))
        return { ok: false, error: "weak_password" };
      const db = ctx.db();
      const rows = await db.select().from(users).where(eq(users.identifier, ident.identifier)).limit(1);
      const user = rows[0];
      if (!user)
        return { ok: false, error: "invalid_code" };
      const resets = await db.select().from(passwordResets).where(eq(passwordResets.userId, user.id)).orderBy(desc(passwordResets.id)).limit(1);
      const reset = resets[0];
      if (!reset || reset.expiresAt.getTime() <= Date.now())
        return { ok: false, error: "invalid_code" };
      const codeHash = await sha256Hex(`${user.id}:${args.code}`);
      if (codeHash !== reset.codeHash)
        return { ok: false, error: "invalid_code" };
      const salt = randomHex(16);
      const passwordHash = await pbkdf2Hex(args.newPassword, salt);
      await db.update(users).set({ passwordHash, passwordSalt: salt }).where(eq(users.id, user.id));
      await db.delete(passwordResets).where(eq(passwordResets.userId, user.id));
      await db.delete(sessions).where(eq(sessions.userId, user.id));
      return { ok: true, error: null };
    }
  }),
  getPasswordRecovery: defineAction({
    description: "Reports whether this page load arrived from a Supabase password-recovery email link (GitHub Pages edition: the link lands with a recovery session in the URL hash, which the static backend captures and holds). The hosted edition never receives such links \u2014 its recovery is the on-screen code flow \u2014 so it always answers pending=false. `error` carries the recovery link's failure code (e.g. 'otp_expired') when the link itself was rejected.",
    request: object({}),
    response: object({ pending: boolean2(), email: string2().nullable(), error: string2().nullable() }),
    async handler() {
      return { pending: false, email: null, error: null };
    }
  }),
  completePasswordRecovery: defineAction({
    description: "Finishes a Supabase recovery-link sign-in (GitHub Pages edition): sets the new password on the held recovery session via Supabase Auth (PUT /auth/v1/user) and returns the full sign-in result, so the student lands inside the platform. Only the static backend can have a pending recovery; the hosted edition answers error 'recovery_not_available'.",
    request: object({ newPassword: string2().min(1).max(72) }),
    response: authResultSchema,
    async handler() {
      return authFail("recovery_not_available");
    }
  }),
  requestLoginCode: defineAction({
    description: "Starts sign-in with a one-time code. A banned account gets no code on any channel: the response is ok=false with error 'account_banned'. For email accounts the code is requested from Supabase Auth (8 digits, emailed to the student, valid 1 hour; sign-in only \u2014 the send never creates a Supabase user) and the response channel is 'supabase'. Because the project's emailed message is rendered by its dashboard email template \u2014 which may deliver a sign-in link instead of the code \u2014 every 'supabase' response also carries a freshly issued local 6-digit backupCode (valid 10 minutes) that the login screen reveals on demand, so code sign-in always works. If Supabase refuses a resend because a code was emailed moments ago (its ~60-second anti-spam cooldown), the response stays on channel 'supabase' and carries retryAfterSeconds \u2014 the already-emailed code is still valid. When Supabase is genuinely unavailable (including 'no such user' for a not-yet-linked email) \u2014 and always for phone accounts \u2014 the platform's own 6-digit code becomes the primary channel ('local', returned in `code`). Unknown identifiers answer channel 'none'.",
    privileged: [PrivilegedContracts.supabaseSendOtp],
    request: object({ identifier: string2().trim().min(3).max(120) }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      code: string2().nullable(),
      backupCode: string2().nullable(),
      channel: _enum(["supabase", "local", "none"]),
      expiresInMinutes: number2(),
      retryAfterSeconds: number2().nullable()
    }),
    async handler(ctx, args) {
      const none = { ok: true, error: null, code: null, backupCode: null, channel: "none", expiresInMinutes: 10, retryAfterSeconds: null };
      const ident = normalizeIdentifier(args.identifier);
      if (!ident)
        return none;
      const db = ctx.db();
      const rows = await db.select().from(users).where(eq(users.identifier, ident.identifier)).limit(1);
      const user = rows[0];
      if (!user)
        return none;
      if (user.bannedAt) {
        return { ok: false, error: "account_banned", code: null, backupCode: null, channel: "none", expiresInMinutes: 10, retryAfterSeconds: null };
      }
      if (ident.type === "email") {
        try {
          const sb = await ctx.executePrivileged(PrivilegedContracts.supabaseSendOtp, {
            email: ident.identifier
          });
          if (sb.ok) {
            const backupCode = await issueLocalLoginCode(ctx, user.id);
            return { ok: true, error: null, code: null, backupCode, channel: "supabase", expiresInMinutes: 60, retryAfterSeconds: null };
          }
          const wait = /after (\d+) seconds/.exec(sb.error ?? "");
          if (wait) {
            const backupCode = await issueLocalLoginCode(ctx, user.id);
            return {
              ok: true,
              error: null,
              code: null,
              backupCode,
              channel: "supabase",
              expiresInMinutes: 60,
              retryAfterSeconds: Number(wait[1])
            };
          }
        } catch {}
      }
      const code = await issueLocalLoginCode(ctx, user.id);
      return { ok: true, error: null, code, backupCode: null, channel: "local", expiresInMinutes: 10, retryAfterSeconds: null };
    }
  }),
  verifyLoginCode: defineAction({
    description: "Completes sign-in with the one-time code for this email/phone \u2014 this is both the code-only sign-in path (its own tab on the sign-in screen) and the confirmation step that issues a newly REGISTERED account its first session (password sign-in itself is one-step and never lands here). A banned account is refused with error 'account_banned' before any code is checked: an 8-digit code for an email account is verified by Supabase Auth, and success links the account to its permanent Supabase UUID (the migration path for pre-existing local accounts) and mirrors its profile; a 6-digit code is verified against the platform's own server \u2014 that covers the phone/fallback channel and the backup code issued alongside every emailed Supabase code (for when the email arrives as a sign-in link instead of a code). Only a successful verify issues a session token; it also migrates the account onto its permanent stable UUID if it somehow lacks one and claims any pre-account guest progress.",
    privileged: [PrivilegedContracts.supabaseVerifyOtp, PrivilegedContracts.supabaseSyncProfile],
    request: object({
      identifier: string2().trim().min(3).max(120),
      code: string2().trim().regex(/^[0-9]{6,8}$/),
      remember: boolean2().default(true)
    }),
    response: authResultSchema,
    async handler(ctx, args) {
      const ident = normalizeIdentifier(args.identifier);
      if (!ident)
        return authFail("invalid_code");
      const db = ctx.db();
      const rows = await db.select().from(users).where(eq(users.identifier, ident.identifier)).limit(1);
      const user = rows[0];
      if (!user)
        return authFail("invalid_code");
      if (user.bannedAt)
        return authFail("account_banned");
      if (ident.type === "email" && args.code.length === 8) {
        let sbOk = false;
        let sbId = null;
        try {
          const sb = await ctx.executePrivileged(PrivilegedContracts.supabaseVerifyOtp, {
            email: ident.identifier,
            code: args.code
          });
          sbOk = sb.ok;
          sbId = sb.supabaseUserId;
        } catch {
          sbOk = false;
        }
        if (!sbOk || !sbId)
          return authFail("invalid_code");
        let linkedUser = user;
        try {
          linkedUser = await linkSupabaseAccount(ctx, user, sbId);
        } catch {
          linkedUser = user;
        }
        const stableUser = await withStableAccountId(ctx, linkedUser);
        await syncSupabaseProfile(ctx, stableUser);
        const claimed = await claimLegacyAttempts(ctx, user.id);
        const token = await createSession(ctx, user.id, args.remember);
        ctx.invalidateQueries();
        return authSuccess(token, stableUser, claimed);
      }
      const codes = await db.select().from(loginCodes).where(eq(loginCodes.userId, user.id)).orderBy(desc(loginCodes.id)).limit(1);
      const entry = codes[0];
      if (!entry || entry.expiresAt.getTime() <= Date.now())
        return authFail("invalid_code");
      const codeHash = await sha256Hex(`${user.id}:login:${args.code}`);
      if (codeHash !== entry.codeHash)
        return authFail("invalid_code");
      await db.delete(loginCodes).where(eq(loginCodes.userId, user.id));
      const stableUser = await withStableAccountId(ctx, user);
      const claimed = await claimLegacyAttempts(ctx, user.id);
      const token = await createSession(ctx, user.id, args.remember);
      ctx.invalidateQueries();
      return authSuccess(token, stableUser, claimed);
    }
  }),
  linkStudent: defineAction({
    description: "Links a student account to the signed-in parent/teacher account, by the student's email/phone or personal link code.",
    request: object({
      token: string2().min(10).max(120),
      studentKey: string2().trim().min(3).max(120)
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      student: publicUserSchema.nullable()
    }),
    async handler(ctx, args) {
      const guardian = await userForToken(ctx, args.token);
      if (!guardian)
        return { ok: false, error: "unauthorized", student: null };
      if (guardian.role === "student")
        return { ok: false, error: "not_guardian", student: null };
      const db = ctx.db();
      let student;
      const ident = normalizeIdentifier(args.studentKey);
      if (ident) {
        const rows = await db.select().from(users).where(eq(users.identifier, ident.identifier)).limit(1);
        student = rows[0];
      }
      if (!student) {
        const rows = await db.select().from(users).where(eq(users.linkCode, args.studentKey.trim().toUpperCase())).limit(1);
        student = rows[0];
      }
      if (!student || student.role !== "student")
        return { ok: false, error: "student_not_found", student: null };
      if (student.id === guardian.id)
        return { ok: false, error: "student_not_found", student: null };
      const existing = await db.select().from(accountLinks).where(and(eq(accountLinks.guardianId, guardian.id), eq(accountLinks.studentId, student.id))).limit(1);
      if (!existing[0]) {
        await db.insert(accountLinks).values({ guardianId: guardian.id, studentId: student.id });
      }
      ctx.invalidateQueries();
      return { ok: true, error: null, student: toPublicUser(student) };
    }
  }),
  getLinkedStudents: defineAction({
    description: "Lists the students linked to the signed-in parent/teacher, each with progress statistics.",
    request: object({ token: string2().min(10).max(120) }),
    response: object({
      students: array(object({
        user: publicUserSchema,
        stats: statsSchema,
        lastAttemptAt: string2().nullable()
      }))
    }),
    async handler(ctx, args) {
      const guardian = await userForToken(ctx, args.token);
      if (!guardian || guardian.role === "student")
        return { students: [] };
      const db = ctx.db();
      const links = await db.select().from(accountLinks).where(eq(accountLinks.guardianId, guardian.id));
      const out = [];
      for (const link of links) {
        const rows = await db.select().from(users).where(eq(users.id, link.studentId)).limit(1);
        const student = rows[0];
        if (!student)
          continue;
        const studentAttempts = await db.select().from(attempts).where(eq(attempts.userId, student.id)).orderBy(desc(attempts.id));
        out.push({
          user: toPublicUser(student),
          stats: statsOf(studentAttempts),
          lastAttemptAt: studentAttempts[0] ? studentAttempts[0].createdAt.toISOString() : null
        });
      }
      return { students: out };
    }
  }),
  getStudentProgress: defineAction({
    description: "Returns a linked student's recent attempts and statistics for the parent/teacher report.",
    request: object({
      token: string2().min(10).max(120),
      studentId: number2().int().positive(),
      limit: number2().int().positive().max(100).default(30)
    }),
    response: object({
      student: publicUserSchema.nullable(),
      attempts: array(attemptSummarySchema),
      stats: statsSchema
    }),
    async handler(ctx, args) {
      const empty = { student: null, attempts: [], stats: statsOf([]) };
      const guardian = await userForToken(ctx, args.token);
      if (!guardian || guardian.role === "student")
        return empty;
      const db = ctx.db();
      const links = await db.select().from(accountLinks).where(and(eq(accountLinks.guardianId, guardian.id), eq(accountLinks.studentId, args.studentId))).limit(1);
      if (!links[0])
        return empty;
      const rows = await db.select().from(users).where(eq(users.id, args.studentId)).limit(1);
      const student = rows[0];
      if (!student)
        return empty;
      const all = await db.select().from(attempts).where(eq(attempts.userId, student.id)).orderBy(desc(attempts.id));
      return {
        student: toPublicUser(student),
        attempts: all.slice(0, args.limit).map(toSummary),
        stats: statsOf(all)
      };
    }
  }),
  getSettings: defineAction({
    description: "Returns all saved user preferences (theme, language, student name) as a key/value map.",
    request: object({}),
    response: object({ values: record(string2(), string2()) }),
    async handler(ctx) {
      const db = ctx.db();
      const rows = await db.select().from(settings);
      const values = {};
      for (const row of rows)
        values[row.key] = row.value;
      return { values };
    }
  }),
  saveSettings: defineAction({
    description: "Saves user preferences (theme, language, student name) as key/value pairs.",
    request: object({
      values: record(string2().max(40), string2().max(500)).refine((v) => Object.keys(v).length <= 20, { message: "too many settings" })
    }),
    response: okResponse,
    async handler(ctx, args) {
      const db = ctx.db();
      for (const [key, value] of Object.entries(args.values)) {
        await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } });
      }
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  recordAttempt: defineAction({
    description: "Records a finished exam or practice session with its full question snapshot, owned by the signed-in account \u2014 a valid session token is required, so every result lands on the student's account and accumulates into their progress and totals on the server. When the account is linked to Supabase the attempt is also mirrored to the Supabase attempts table (best effort \u2014 the local row is the fallback of record).",
    privileged: [PrivilegedContracts.supabaseSyncAttempt],
    request: object({
      token: tokenField,
      bankId: string2().min(3).max(40),
      stage: string2().min(1).max(10),
      grade: string2().min(1).max(10),
      subject: string2().min(1).max(30),
      topic: string2().min(1).max(120).nullable().optional(),
      mode: _enum(["exam", "practice"]),
      total: number2().int().min(1).max(200),
      correct: number2().int().min(0).max(200),
      durationSec: number2().int().min(0).max(86400),
      timeLimitSec: number2().int().min(0).max(86400).nullable(),
      detail: array(detailItemSchema).min(1).max(200)
    }),
    response: object({ id: number2() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const scorePct = Math.round(args.correct / args.total * 1000) / 10;
      const result = await db.insert(attempts).values({
        userId: user.id,
        bankId: args.bankId,
        stage: args.stage,
        grade: args.grade,
        subject: args.subject,
        topic: args.topic ?? null,
        mode: args.mode,
        total: args.total,
        correct: args.correct,
        scorePct,
        durationSec: args.durationSec,
        timeLimitSec: args.timeLimitSec,
        detail: JSON.stringify(args.detail)
      }).returning({ id: attempts.id });
      const inserted = result[0];
      if (!inserted)
        throw new Error("recordAttempt: insert returned no rows");
      if (user?.supabaseId) {
        try {
          await ctx.executePrivileged(PrivilegedContracts.supabaseSyncAttempt, {
            supabaseUserId: user.supabaseId,
            subject: args.subject,
            score: args.correct,
            total: args.total
          });
        } catch {}
      }
      ctx.invalidateQueries();
      return { id: inserted.id };
    }
  }),
  reportCheatAttempt: defineAction({
    description: "Records one anti-cheat episode from a running exam (mode 'exam' only): the student hid the exam screen (kind 'tab_switch' \u2014 switching apps, switching tabs or minimizing) or the window lost focus (kind 'window_blur'). Called live by the exam screens the moment an episode starts, so the event is saved even if the student then quits the exam unfinished. Requires a signed-in account; returns whether the event was stored and the account's all-time recorded cheat-attempt total. A generous per-account daily cap (300) silently stops storing beyond it so a misbehaving client cannot flood the table.",
    request: object({
      token: tokenField,
      bankId: string2().min(3).max(40),
      stage: string2().min(1).max(10),
      grade: string2().min(1).max(10),
      subject: string2().min(1).max(30),
      examKind: _enum(["standard", "interactive"]),
      kind: _enum(["tab_switch", "window_blur"])
    }),
    response: object({ recorded: boolean2(), total: number2() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { recorded: false, total: 0 };
      const mine = await db.select({ id: cheatEvents.id, createdAt: cheatEvents.createdAt }).from(cheatEvents).where(eq(cheatEvents.userId, user.id));
      const startOfToday = new Date;
      startOfToday.setHours(0, 0, 0, 0);
      const todayCount = mine.filter((r) => r.createdAt >= startOfToday).length;
      if (todayCount >= 300)
        return { recorded: false, total: mine.length };
      await db.insert(cheatEvents).values({
        userId: user.id,
        bankId: args.bankId,
        stage: args.stage,
        grade: args.grade,
        subject: args.subject,
        examKind: args.examKind,
        kind: args.kind
      });
      return { recorded: true, total: mine.length + 1 };
    }
  }),
  listAttempts: defineAction({
    description: "Lists the signed-in account's recent attempts (or guest attempts when signed out) plus aggregate statistics.",
    request: object({
      token: tokenField,
      limit: number2().int().positive().max(100).default(30)
    }),
    response: object({
      attempts: array(attemptSummarySchema),
      stats: statsSchema
    }),
    async handler(ctx, args) {
      const db = ctx.db();
      const user = await userForToken(ctx, args.token);
      const all = user ? await db.select().from(attempts).where(eq(attempts.userId, user.id)).orderBy(desc(attempts.id)) : await db.select().from(attempts).where(isNull(attempts.userId)).orderBy(desc(attempts.id));
      return {
        attempts: all.slice(0, args.limit).map(toSummary),
        stats: statsOf(all)
      };
    }
  }),
  getAttempt: defineAction({
    description: "Returns one saved attempt with its review detail, when it belongs to the caller, is un-owned guest progress, belongs to a linked student, or the caller is an admin.",
    request: object({ token: tokenField, id: number2().int().positive() }),
    response: object({
      attempt: attemptSummarySchema.extend({ detail: array(detailItemSchema) })
    }),
    async handler(ctx, args) {
      const db = ctx.db();
      const rows = await db.select().from(attempts).where(eq(attempts.id, args.id)).limit(1);
      const row = rows[0];
      if (!row)
        throw new Error("attempt not found");
      if (row.userId !== null) {
        const user = await userForToken(ctx, args.token);
        if (!user)
          throw new Error("attempt not found");
        if (user.id !== row.userId && user.role !== "admin") {
          const links = await db.select().from(accountLinks).where(and(eq(accountLinks.guardianId, user.id), eq(accountLinks.studentId, row.userId))).limit(1);
          if (!links[0])
            throw new Error("attempt not found");
        }
      }
      return {
        attempt: {
          ...toSummary(row),
          detail: detailItemSchema.array().parse(JSON.parse(row.detail))
        }
      };
    }
  }),
  deleteAttempt: defineAction({
    description: "Deletes one of the caller's saved attempts (or an un-owned guest attempt when signed out).",
    request: object({ token: tokenField, id: number2().int().positive() }),
    response: okResponse,
    async handler(ctx, args) {
      const db = ctx.db();
      const rows = await db.select().from(attempts).where(eq(attempts.id, args.id)).limit(1);
      const row = rows[0];
      if (row) {
        if (row.userId === null) {
          await db.delete(attempts).where(eq(attempts.id, args.id));
        } else {
          const user = await userForToken(ctx, args.token);
          if (user && user.id === row.userId) {
            await db.delete(attempts).where(eq(attempts.id, args.id));
          }
        }
      }
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  clearProgress: defineAction({
    description: "Deletes all saved attempts of the signed-in account (or all guest attempts when signed out).",
    request: object({ token: tokenField }),
    response: okResponse,
    async handler(ctx, args) {
      const db = ctx.db();
      const user = await userForToken(ctx, args.token);
      if (user)
        await db.delete(attempts).where(eq(attempts.userId, user.id));
      else
        await db.delete(attempts).where(isNull(attempts.userId));
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  exportProgress: defineAction({
    description: "Exports the caller's progress document (settings + own attempts with review detail) as JSON.",
    request: object({ token: tokenField }),
    response: object({
      version: literal(1),
      exportedAt: string2(),
      settings: record(string2(), string2()),
      attempts: array(attemptSummarySchema.extend({ detail: array(detailItemSchema) }))
    }),
    async handler(ctx, args) {
      const db = ctx.db();
      const user = await userForToken(ctx, args.token);
      const settingRows = await db.select().from(settings);
      const settingsMap = {};
      for (const row of settingRows)
        settingsMap[row.key] = row.value;
      const rows = user ? await db.select().from(attempts).where(eq(attempts.userId, user.id)).orderBy(desc(attempts.id)) : await db.select().from(attempts).where(isNull(attempts.userId)).orderBy(desc(attempts.id));
      return {
        version: 1,
        exportedAt: new Date().toISOString(),
        settings: settingsMap,
        attempts: rows.map((row) => ({
          ...toSummary(row),
          detail: detailItemSchema.array().parse(JSON.parse(row.detail))
        }))
      };
    }
  }),
  importProgress: defineAction({
    description: "Imports a progress document previously produced by exportProgress: restores settings and appends all attempts to the caller's account.",
    request: object({
      token: tokenField,
      payload: object({
        version: number2().optional(),
        settings: record(string2(), string2()).optional(),
        attempts: array(object({
          bankId: string2().min(3).max(40),
          stage: string2().min(1).max(10),
          grade: string2().min(1).max(10),
          subject: string2().min(1).max(30),
          mode: _enum(["exam", "practice"]),
          total: number2().int().min(1).max(200),
          correct: number2().int().min(0).max(200),
          durationSec: number2().int().min(0).max(86400),
          timeLimitSec: number2().int().min(0).max(86400).nullable(),
          detail: array(detailItemSchema).min(1).max(200)
        })).max(1000).optional()
      })
    }),
    response: object({ imported: number2() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const user = await userForToken(ctx, args.token);
      let imported = 0;
      if (args.payload.settings) {
        for (const [key, value] of Object.entries(args.payload.settings)) {
          if (key.length > 40 || value.length > 500)
            continue;
          await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } });
        }
      }
      for (const a of args.payload.attempts ?? []) {
        const scorePct = Math.round(a.correct / a.total * 1000) / 10;
        await db.insert(attempts).values({
          userId: user?.id ?? null,
          bankId: a.bankId,
          stage: a.stage,
          grade: a.grade,
          subject: a.subject,
          mode: a.mode,
          total: a.total,
          correct: a.correct,
          scorePct,
          durationSec: a.durationSec,
          timeLimitSec: a.timeLimitSec,
          detail: JSON.stringify(a.detail)
        });
        imported++;
      }
      ctx.invalidateQueries();
      return { imported };
    }
  }),
  claimProgress: defineAction({
    description: "Claims any remaining un-owned guest attempts for the signed-in account and returns how many were moved.",
    request: object({ token: string2().min(10).max(120) }),
    response: object({ claimed: number2() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { claimed: 0 };
      const claimed = await claimLegacyAttempts(ctx, user.id);
      if (claimed > 0)
        ctx.invalidateQueries();
      return { claimed };
    }
  }),
  recordGameResult: defineAction({
    description: "Records a finished educational-game round (speed / true-false / order / match / classify / memory) with its points, owned by the signed-in account \u2014 a valid session token is required, so points accumulate on the student's account on the server; awards the daily-challenge bonus once per day. A store-bought points doubler valid today is consumed here and doubles the round's base points (the daily bonus is not doubled). When the account is linked to Supabase the result is also mirrored to the Supabase game_results table (best effort).",
    privileged: [PrivilegedContracts.supabaseSyncGameResult],
    request: object({
      token: tokenField,
      gameType: _enum(GAME_TYPES),
      bankId: string2().min(3).max(40),
      stage: string2().min(1).max(10),
      grade: string2().min(1).max(10),
      subject: string2().min(1).max(30),
      points: number2().int().min(0).max(1000),
      correct: number2().int().min(0).max(200),
      total: number2().int().min(1).max(200),
      durationSec: number2().int().min(0).max(86400),
      localDate: string2().regex(/^\d{4}-\d{2}-\d{2}$/)
    }),
    response: object({ id: number2(), pointsAwarded: number2(), bonus: number2(), dailyCompleted: boolean2(), boosted: boolean2() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const ownerCond = eq(gameResults.userId, user.id);
      let bonus = 0;
      let dailyCompleted = false;
      let boosted = false;
      let basePoints = args.points;
      const boosts = await db.select({ id: storePurchases.id }).from(storePurchases).where(and(eq(storePurchases.userId, user.id), eq(storePurchases.itemId, "points_boost"), eq(storePurchases.localDate, args.localDate), eq(storePurchases.used, 0))).limit(1);
      if (boosts[0]) {
        boosted = true;
        basePoints = args.points * 2;
        await db.update(storePurchases).set({ used: 1 }).where(eq(storePurchases.id, boosts[0].id));
      }
      if (args.gameType === dailyGameForDate(args.localDate)) {
        const todays = await db.select({ id: gameResults.id }).from(gameResults).where(and(ownerCond, eq(gameResults.localDate, args.localDate), eq(gameResults.dailyBonus, 1))).limit(1);
        if (!todays[0]) {
          bonus = DAILY_BONUS_POINTS;
        } else {
          const extras = await db.select({ id: storePurchases.id }).from(storePurchases).where(and(eq(storePurchases.userId, user.id), eq(storePurchases.itemId, "daily_extra"), eq(storePurchases.localDate, args.localDate), eq(storePurchases.used, 0))).limit(1);
          if (extras[0]) {
            bonus = DAILY_BONUS_POINTS;
            await db.update(storePurchases).set({ used: 1 }).where(eq(storePurchases.id, extras[0].id));
          }
        }
        dailyCompleted = true;
      }
      const pointsAwarded = basePoints + bonus;
      const result = await db.insert(gameResults).values({
        userId: user?.id ?? null,
        gameType: args.gameType,
        bankId: args.bankId,
        stage: args.stage,
        grade: args.grade,
        subject: args.subject,
        points: pointsAwarded,
        correct: args.correct,
        total: args.total,
        durationSec: args.durationSec,
        localDate: args.localDate,
        dailyBonus: bonus > 0 ? 1 : 0
      }).returning({ id: gameResults.id });
      const inserted = result[0];
      if (!inserted)
        throw new Error("recordGameResult: insert returned no rows");
      if (user?.supabaseId) {
        try {
          await ctx.executePrivileged(PrivilegedContracts.supabaseSyncGameResult, {
            supabaseUserId: user.supabaseId,
            game: args.gameType,
            points: pointsAwarded
          });
        } catch {}
      }
      ctx.invalidateQueries();
      return { id: inserted.id, pointsAwarded, bonus, dailyCompleted, boosted };
    }
  }),
  getGameStats: defineAction({
    description: "Returns the caller's educational-games statistics: total points, day streak, earned badges, today's daily-challenge state and recent game results.",
    request: object({
      token: tokenField,
      today: string2().regex(/^\d{4}-\d{2}-\d{2}$/)
    }),
    response: gameStatsSchema,
    async handler(ctx, args) {
      const db = ctx.db();
      const user = await userForToken(ctx, args.token);
      const rows = user ? await db.select().from(gameResults).where(eq(gameResults.userId, user.id)).orderBy(desc(gameResults.id)) : await db.select().from(gameResults).where(isNull(gameResults.userId)).orderBy(desc(gameResults.id));
      let dailyExtraAvailable = 0;
      if (user) {
        const extras = await db.select({ id: storePurchases.id }).from(storePurchases).where(and(eq(storePurchases.userId, user.id), eq(storePurchases.itemId, "daily_extra"), eq(storePurchases.localDate, args.today), eq(storePurchases.used, 0)));
        dailyExtraAvailable = extras.length;
      }
      return {
        ...computeGameStats(rows, args.today, dailyExtraAvailable),
        levelOverride: user?.levelOverride ?? null
      };
    }
  }),
  getCertificates: defineAction({
    description: "Returns the signed-in account's certificates: for every certificate kind, whether its achievement is earned (computed live from the account's real game points, exam/practice attempts and duel wins), the progress toward it, and \u2014 once claimed \u2014 the issue date and serial number of the issued certificate.",
    request: object({ token: tokenField }),
    response: object({
      certificates: array(object({
        kind: _enum(CERT_KINDS),
        earned: boolean2(),
        progress: number2(),
        target: number2(),
        metric: number2().nullable(),
        issuedAt: string2().nullable(),
        serial: string2().nullable(),
        verifyCode: string2().nullable()
      }))
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { certificates: [] };
      const db = ctx.db();
      const states = await certificateStates(ctx, user.id);
      const issued = await db.select().from(certificates).where(eq(certificates.userId, user.id));
      const issuedOf = new Map(issued.map((c) => [c.kind, c]));
      return {
        certificates: states.map((s) => {
          const row = issuedOf.get(s.kind);
          const serial = row ? `EMT-${user.id}-${row.id}` : null;
          return {
            kind: s.kind,
            earned: s.earned,
            progress: s.progress,
            target: s.target,
            metric: s.metric,
            issuedAt: row ? row.createdAt.toISOString() : null,
            serial,
            verifyCode: serial ? certVerifyCode(serial) : null
          };
        })
      };
    }
  }),
  claimCertificate: defineAction({
    description: "Issues a certificate to the signed-in account once the server verifies its achievement from the account's real data (error 'not_earned' otherwise). Idempotent: claiming an already-issued certificate returns the original issue date and serial instead of creating a duplicate.",
    request: object({
      token: string2().min(10).max(120),
      kind: _enum(CERT_KINDS)
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      issuedAt: string2().nullable(),
      serial: string2().nullable()
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", issuedAt: null, serial: null };
      const states = await certificateStates(ctx, user.id);
      const state = states.find((s) => s.kind === args.kind);
      if (!state || !state.earned)
        return { ok: false, error: "not_earned", issuedAt: null, serial: null };
      const db = ctx.db();
      const existing = await db.select().from(certificates).where(and(eq(certificates.userId, user.id), eq(certificates.kind, args.kind))).limit(1);
      if (existing[0]) {
        return { ok: true, error: null, issuedAt: existing[0].createdAt.toISOString(), serial: `EMT-${user.id}-${existing[0].id}` };
      }
      const inserted = await db.insert(certificates).values({ userId: user.id, kind: args.kind }).returning();
      const row = inserted[0];
      if (!row)
        return { ok: false, error: "server_error", issuedAt: null, serial: null };
      ctx.invalidateQueries();
      return { ok: true, error: null, issuedAt: row.createdAt.toISOString(), serial: `EMT-${user.id}-${row.id}` };
    }
  }),
  getMyCertificates: defineAction({
    description: "Returns every certificate actually issued to the signed-in account \u2014 the standard achievement kinds and the seasonal-challenge kinds \u2014 each with its serial number, verification code and issue date, for the achievement profile page (\u0645\u0644\u0641 \u0627\u0644\u0625\u0646\u062C\u0627\u0632).",
    request: object({ token: tokenField }),
    response: object({
      certificates: array(object({
        serial: string2(),
        verifyCode: string2(),
        kind: string2(),
        issuedAt: string2()
      }))
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { certificates: [] };
      const db = ctx.db();
      const rows = await db.select().from(certificates).where(eq(certificates.userId, user.id)).orderBy(desc(certificates.id));
      return {
        certificates: rows.map((r) => {
          const serial = `EMT-${user.id}-${r.id}`;
          return { serial, verifyCode: certVerifyCode(serial), kind: r.kind, issuedAt: r.createdAt.toISOString() };
        })
      };
    }
  }),
  verifyCertificate: defineAction({
    description: "Public certificate verification (no account or token needed): given a certificate's serial number (EMT-<account>-<id>, as printed on it and encoded in its QR code) and the 6-character verification code printed beside the QR, confirms whether the platform really issued that certificate and returns the student's name, stage/grade, the certificate kind and its issue date. A wrong code, an unknown serial and a malformed serial all answer found=false so nothing about other accounts leaks.",
    request: object({
      serial: string2().trim().min(3).max(40),
      code: string2().trim().min(4).max(12)
    }),
    response: object({
      found: boolean2(),
      studentName: string2().nullable(),
      stage: string2().nullable(),
      grade: string2().nullable(),
      kind: string2().nullable(),
      issuedAt: string2().nullable(),
      serial: string2().nullable()
    }),
    async handler(ctx, args) {
      const notFound = { found: false, studentName: null, stage: null, grade: null, kind: null, issuedAt: null, serial: null };
      const parsed = parseCertSerial(args.serial);
      if (!parsed)
        return notFound;
      const code = args.code.trim().toUpperCase().replace(/[\s-]+/g, "");
      if (code !== certVerifyCode(parsed.serial))
        return notFound;
      const db = ctx.db();
      const rows = await db.select().from(certificates).where(eq(certificates.id, parsed.rowId)).limit(1);
      const row = rows[0];
      if (!row || row.userId !== parsed.userId)
        return notFound;
      const owner = await userRowById(ctx, row.userId);
      if (!owner)
        return notFound;
      return {
        found: true,
        studentName: owner.name,
        stage: owner.stage,
        grade: owner.grade,
        kind: row.kind,
        issuedAt: row.createdAt.toISOString(),
        serial: parsed.serial
      };
    }
  }),
  getGameLeaderboard: defineAction({
    description: "Returns the educational-games leaderboard: the top 10 accounts by total game points, plus the caller's own rank and points when signed in.",
    request: object({ token: tokenField }),
    response: object({
      entries: array(object({
        rank: number2(),
        name: string2(),
        points: number2(),
        gamesPlayed: number2(),
        isMe: boolean2(),
        rankTier: _enum(["bronze", "silver", "gold", "diamond", "super", "legendary", "global"]),
        isAdmin: boolean2()
      })),
      me: object({ rank: number2(), points: number2() }).nullable()
    }),
    async handler(ctx, args) {
      const db = ctx.db();
      const me = await userForToken(ctx, args.token);
      const rankTiers = await allTimeRankTiers(ctx);
      const rows = await db.select({ userId: gameResults.userId, points: gameResults.points }).from(gameResults);
      const totals = new Map;
      for (const r of rows) {
        if (r.userId === null)
          continue;
        const cur = totals.get(r.userId) ?? { points: 0, games: 0 };
        cur.points += r.points;
        cur.games += 1;
        totals.set(r.userId, cur);
      }
      const userRows = await db.select({ id: users.id, name: users.name, role: users.role }).from(users);
      const nameOf = new Map(userRows.map((u) => [u.id, u.name]));
      const roleOf = new Map(userRows.map((u) => [u.id, u.role]));
      const ranked = [...totals.entries()].map(([userId, v]) => ({ userId, name: nameOf.get(userId) ?? "", points: v.points, games: v.games })).filter((e) => e.name.length > 0).sort((a, b) => b.points - a.points || a.userId - b.userId);
      const myIndex = me ? ranked.findIndex((e) => e.userId === me.id) : -1;
      return {
        entries: ranked.slice(0, 10).map((e, i) => ({
          rank: i + 1,
          name: e.name,
          points: e.points,
          gamesPlayed: e.games,
          isMe: me !== null && e.userId === me.id,
          rankTier: rankTiers.get(e.userId) ?? "bronze",
          isAdmin: roleOf.get(e.userId) === "admin"
        })),
        me: me && myIndex >= 0 ? { rank: myIndex + 1, points: ranked[myIndex].points } : null
      };
    }
  }),
  recordUsage: defineAction({
    description: "Records active usage minutes for the caller (signed-in account, or guest usage when no token is given) for one local day. The client pings one minute at a time while the platform is open and visible; a day is capped at 1440 minutes. Returns the caller's minutes for that day and total minutes across all days.",
    request: object({
      token: tokenField,
      localDate: string2().regex(/^\d{4}-\d{2}-\d{2}$/),
      minutes: number2().int().min(1).max(30)
    }),
    response: object({ minutesToday: number2(), totalMinutes: number2() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const user = await userForToken(ctx, args.token);
      const ownerCond = user ? eq(usageMinutes.userId, user.id) : isNull(usageMinutes.userId);
      const existing = await db.select().from(usageMinutes).where(and(ownerCond, eq(usageMinutes.localDate, args.localDate))).limit(1);
      const row = existing[0];
      if (row) {
        await db.update(usageMinutes).set({ minutes: Math.min(1440, row.minutes + args.minutes), updatedAt: new Date }).where(eq(usageMinutes.id, row.id));
      } else {
        await db.insert(usageMinutes).values({
          userId: user?.id ?? null,
          localDate: args.localDate,
          minutes: Math.min(1440, args.minutes)
        });
      }
      const all = await db.select({ minutes: usageMinutes.minutes, localDate: usageMinutes.localDate }).from(usageMinutes).where(ownerCond);
      return {
        minutesToday: all.filter((r) => r.localDate === args.localDate).reduce((s, r) => s + r.minutes, 0),
        totalMinutes: all.reduce((s, r) => s + r.minutes, 0)
      };
    }
  }),
  getLeaderboards: defineAction({
    description: "Returns the platform leaderboards (top 10 accounts each): game points ranking, top exam/practice success rates (correct \xF7 answered, accounts with at least 10 answered questions), and site usage-time ranking \u2014 every entry carries the account's game points, success rate and total usage minutes so the boards can show a usage-hours column. Also returns the signed-in caller's own rank in each board (null fields when signed out or not ranked).",
    request: object({ token: tokenField }),
    response: object({
      games: array(boardEntrySchema),
      scores: array(boardEntrySchema),
      usage: array(boardEntrySchema),
      me: object({
        gamesRank: number2().nullable(),
        gamesPoints: number2(),
        scoresRank: number2().nullable(),
        successPct: number2().nullable(),
        usageRank: number2().nullable(),
        usageMinutes: number2()
      }).nullable()
    }),
    async handler(ctx, args) {
      const db = ctx.db();
      const me = await userForToken(ctx, args.token);
      const userRows = await db.select({ id: users.id, name: users.name, avatarPreset: users.avatarPreset, avatarBlobKey: users.avatarBlobKey, profileStyle: users.profileStyle, rankOverride: users.rankOverride, role: users.role }).from(users);
      const nameOf = new Map(userRows.map((u) => [u.id, u.name]));
      const avatarOf = new Map(userRows.map((u) => [u.id, u]));
      const agg = new Map;
      const blank = () => ({ points: 0, games: 0, correct: 0, answered: 0, exams: 0, usageMinutes: 0 });
      const bump = (userId) => {
        if (userId === null)
          return null;
        const cur = agg.get(userId) ?? blank();
        agg.set(userId, cur);
        return cur;
      };
      const gameRows = await db.select({ userId: gameResults.userId, points: gameResults.points }).from(gameResults);
      for (const r of gameRows) {
        const cur = bump(r.userId);
        if (cur) {
          cur.points += r.points;
          cur.games += 1;
        }
      }
      const attemptRows = await db.select({ userId: attempts.userId, correct: attempts.correct, total: attempts.total }).from(attempts);
      for (const r of attemptRows) {
        const cur = bump(r.userId);
        if (cur) {
          cur.correct += r.correct;
          cur.answered += r.total;
          cur.exams += 1;
        }
      }
      const usageRows = await db.select({ userId: usageMinutes.userId, minutes: usageMinutes.minutes }).from(usageMinutes);
      for (const r of usageRows) {
        const cur = bump(r.userId);
        if (cur)
          cur.usageMinutes += r.minutes;
      }
      const all = [...agg.entries()].map(([userId, v]) => ({ userId, name: nameOf.get(userId) ?? "", ...v })).filter((e) => e.name.length > 0);
      const successOf = (e) => e.answered > 0 ? Math.round(e.correct / e.answered * 1000) / 10 : null;
      const gamesRanked = all.filter((e) => e.games > 0).sort((a, b) => b.points - a.points || b.games - a.games || a.userId - b.userId);
      const scoresRanked = all.filter((e) => e.answered >= 10).sort((a, b) => (successOf(b) ?? 0) - (successOf(a) ?? 0) || b.answered - a.answered || a.userId - b.userId);
      const usageRanked = all.filter((e) => e.usageMinutes > 0).sort((a, b) => b.usageMinutes - a.usageMinutes || a.userId - b.userId);
      const urlOf = new Map;
      const shownIds = new Set([...gamesRanked.slice(0, 10), ...scoresRanked.slice(0, 10), ...usageRanked.slice(0, 10)].map((e) => e.userId));
      for (const id of shownIds) {
        const u = avatarOf.get(id);
        if (u?.avatarPreset === "custom" && u.avatarBlobKey) {
          try {
            urlOf.set(id, await ctx.blobs.getUrl(u.avatarBlobKey));
          } catch {
            urlOf.set(id, null);
          }
        }
      }
      const toEntry = (e, i) => ({
        rank: i + 1,
        name: e.name,
        avatarPreset: avatarOf.get(e.userId)?.avatarPreset ?? null,
        avatarUrl: urlOf.get(e.userId) ?? null,
        profileStyle: avatarOf.get(e.userId)?.profileStyle ?? null,
        rankTier: effectiveRankTier(avatarOf.get(e.userId)?.rankOverride, e.points + e.correct * LEAGUE_EXAM_POINT_PER_CORRECT),
        isAdmin: avatarOf.get(e.userId)?.role === "admin",
        points: e.points,
        gamesPlayed: e.games,
        successPct: successOf(e),
        exams: e.exams,
        questionsAnswered: e.answered,
        usageMinutes: e.usageMinutes,
        isMe: me !== null && e.userId === me.id
      });
      const rankIn = (list) => {
        if (!me)
          return null;
        const idx = list.findIndex((e) => e.userId === me.id);
        return idx >= 0 ? idx + 1 : null;
      };
      const myAgg = me ? agg.get(me.id) : undefined;
      return {
        games: gamesRanked.slice(0, 10).map(toEntry),
        scores: scoresRanked.slice(0, 10).map(toEntry),
        usage: usageRanked.slice(0, 10).map(toEntry),
        me: me ? {
          gamesRank: rankIn(gamesRanked),
          gamesPoints: myAgg?.points ?? 0,
          scoresRank: rankIn(scoresRanked),
          successPct: myAgg ? successOf({ userId: me.id, name: me.name, ...myAgg }) : null,
          usageRank: rankIn(usageRanked),
          usageMinutes: myAgg?.usageMinutes ?? 0
        } : null
      };
    }
  }),
  getWeeklyLeague: defineAction({
    description: "Returns the weekly league: the current week's standings (Monday\u2013Sunday by the caller's local date; league points = game points earned that week + 2 per correct exam/practice answer), the caller's own rank, and last week's final top 3 \u2014 the week's champions, who earn the champion badge and the \xAB\u0628\u0637\u0644 \u0627\u0644\u0623\u0633\u0628\u0648\u0639\xBB certificate.",
    request: object({
      token: tokenField,
      today: string2().regex(/^\d{4}-\d{2}-\d{2}$/)
    }),
    response: object({
      weekStart: string2(),
      weekEnd: string2(),
      prevWeekStart: string2(),
      prevWeekEnd: string2(),
      entries: array(leagueEntrySchema),
      champions: array(leagueEntrySchema),
      me: object({ rank: number2(), points: number2(), gamePoints: number2(), examPoints: number2() }).nullable(),
      myPrevRank: number2().nullable(),
      myPrevPoints: number2()
    }),
    async handler(ctx, args) {
      const db = ctx.db();
      const me = await userForToken(ctx, args.token);
      const weekStart = leagueWeekStart(args.today);
      const weekEnd = shiftLocalDate(weekStart, 6);
      const prevWeekStart = shiftLocalDate(weekStart, -7);
      const prevWeekEnd = shiftLocalDate(weekStart, -1);
      const current = await leagueStandings(ctx, weekStart, weekEnd);
      const previous = await leagueStandings(ctx, prevWeekStart, prevWeekEnd);
      const userRows = await db.select({ id: users.id, name: users.name, avatarPreset: users.avatarPreset, avatarBlobKey: users.avatarBlobKey, profileStyle: users.profileStyle, rankOverride: users.rankOverride, role: users.role }).from(users);
      const userOf = new Map(userRows.map((u) => [u.id, u]));
      const shownIds = new Set([...current.slice(0, 10), ...previous.slice(0, 3)].map((e) => e.userId));
      const urlOf = new Map;
      for (const id of shownIds) {
        const u = userOf.get(id);
        if (u?.avatarPreset === "custom" && u.avatarBlobKey) {
          try {
            urlOf.set(id, await ctx.blobs.getUrl(u.avatarBlobKey));
          } catch {
            urlOf.set(id, null);
          }
        }
      }
      const rankPointsMap = await allTimeRankPoints(ctx);
      const toEntry = (e, i) => ({
        rank: i + 1,
        name: userOf.get(e.userId)?.name ?? "",
        avatarPreset: userOf.get(e.userId)?.avatarPreset ?? null,
        avatarUrl: urlOf.get(e.userId) ?? null,
        profileStyle: userOf.get(e.userId)?.profileStyle ?? null,
        rankTier: effectiveRankTier(userOf.get(e.userId)?.rankOverride, rankPointsMap.get(e.userId) ?? 0),
        isAdmin: userOf.get(e.userId)?.role === "admin",
        points: e.points,
        gamePoints: e.gamePoints,
        examPoints: e.examPoints,
        isMe: me !== null && e.userId === me.id
      });
      const myIdx = me ? current.findIndex((e) => e.userId === me.id) : -1;
      const myPrevIdx = me ? previous.findIndex((e) => e.userId === me.id) : -1;
      return {
        weekStart,
        weekEnd,
        prevWeekStart,
        prevWeekEnd,
        entries: current.slice(0, 10).map(toEntry),
        champions: previous.slice(0, 3).map(toEntry),
        me: me && myIdx >= 0 ? { rank: myIdx + 1, points: current[myIdx].points, gamePoints: current[myIdx].gamePoints, examPoints: current[myIdx].examPoints } : null,
        myPrevRank: myPrevIdx >= 0 ? myPrevIdx + 1 : null,
        myPrevPoints: myPrevIdx >= 0 ? previous[myPrevIdx].points : 0
      };
    }
  }),
  getFlashcardDeck: defineAction({
    description: "Deals one flashcard deck (12 cards) for a subject bank to the signed-in student: cards the student previously marked \xAB\u0646\u0627\u0633\u064A\u0647\u0627\xBB (forgotten) come first, then fresh cards from the bank; cards already marked \xAB\u0639\u0627\u0631\u0641\u0647\u0627\xBB (known) are skipped. A card's front is a real bank question; its back is the correct answer with the question's own explanation. Also returns the student's mark counts for the bank.",
    privileged: [PrivilegedContracts.flashcardDeck],
    request: object({
      token: string2().min(10).max(120),
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/)
    }),
    response: object({
      cards: array(object({ index: number2(), front: string2(), answer: string2(), why: string2() })),
      total: number2(),
      knownCount: number2(),
      forgottenCount: number2()
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const db = ctx.db();
      const marks = await db.select().from(flashcardMarks).where(and(eq(flashcardMarks.userId, user.id), eq(flashcardMarks.bankId, args.bankId)));
      const forgotten = marks.filter((m) => m.known === 0).map((m) => m.qIndex);
      const known = marks.filter((m) => m.known === 1).map((m) => m.qIndex);
      const first = [...forgotten];
      for (let i = first.length - 1;i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = first[i];
        first[i] = first[j];
        first[j] = tmp;
      }
      const seedBytes = new Uint8Array(4);
      crypto.getRandomValues(seedBytes);
      const seed = (seedBytes[0] << 24 | seedBytes[1] << 16 | seedBytes[2] << 8 | seedBytes[3]) >>> 0;
      const deck = await ctx.executePrivileged(PrivilegedContracts.flashcardDeck, {
        bankId: args.bankId,
        count: FLASHCARD_DECK_SIZE,
        seed,
        firstIndices: first.slice(0, FLASHCARD_DECK_SIZE),
        skipIndices: known.slice(0, 2000)
      });
      return {
        cards: deck.cards,
        total: deck.total,
        knownCount: known.length,
        forgottenCount: forgotten.length
      };
    }
  }),
  markFlashcard: defineAction({
    description: "Records the signed-in student's judgement on one flashcard: known=true (\xAB\u0639\u0627\u0631\u0641\u0647\u0627\xBB) retires the card from future decks; known=false (\xAB\u0646\u0627\u0633\u064A\u0647\u0627\xBB) makes the platform bring the card back first in the next deck for that bank.",
    request: object({
      token: string2().min(10).max(120),
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      qIndex: number2().int().min(0).max(1e5),
      known: boolean2()
    }),
    response: okResponse,
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const db = ctx.db();
      await db.insert(flashcardMarks).values({ userId: user.id, bankId: args.bankId, qIndex: args.qIndex, known: args.known ? 1 : 0, updatedAt: new Date }).onConflictDoUpdate({
        target: [flashcardMarks.userId, flashcardMarks.bankId, flashcardMarks.qIndex],
        set: { known: args.known ? 1 : 0, updatedAt: new Date }
      });
      return { ok: true };
    }
  }),
  getStore: defineAction({
    description: "Returns the points store for the signed-in account: the spendable balance (total game points earned minus total spent \u2014 spending never lowers the player's level), the catalog with ownership state, today's unused consumables (extra daily-challenge attempts and points doublers) plus held streak shields in each item's extrasToday, and the equipped profile style. The catalog deliberately contains no exam aids of any kind: game consumables, decorative profile styles, companion items and robot items only. For an admin-role account every permanent item (styles, companion, robot) reports owned=true \u2014 the admin unlock \u2014 while balance, totals and level stay exactly as earned.",
    request: object({
      token: string2().min(10).max(120),
      today: string2().regex(/^\d{4}-\d{2}-\d{2}$/)
    }),
    response: storeStateSchema,
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      return storeStateFor(ctx, user, args.today);
    }
  }),
  buyStoreItem: defineAction({
    description: "Buys one points-store item with the account's earned game points. Errors: 'unknown_item', 'already_owned' (a permanent item is bought once), 'insufficient_points', 'daily_extra_limit' (at most 3 extra daily attempts per day), 'points_boost_limit' (at most 3 points doublers per day), 'streak_shield_limit' (at most 2 unused streak shields held). Buying a profile style also equips it. An extra daily attempt and a points doubler are valid for the purchase day only and are consumed automatically (the attempt when the student completes that day's daily challenge again; the doubler on the next recorded game round, doubling its base points). A streak shield is held across days until claiming the daily reward box after exactly one missed day consumes it to keep the streak alive.",
    request: object({
      token: string2().min(10).max(120),
      itemId: string2().min(1).max(40),
      today: string2().regex(/^\d{4}-\d{2}-\d{2}$/)
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      balance: number2(),
      profileStyle: string2().nullable()
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", balance: 0, profileStyle: null };
      const item = STORE_ITEMS.find((i) => i.id === args.itemId);
      if (!item)
        return { ok: false, error: "unknown_item", balance: 0, profileStyle: user.profileStyle ?? null };
      const db = ctx.db();
      const state = await storeStateFor(ctx, user, args.today);
      if ((item.kind === "style" || item.kind === "companion" || item.kind === "robot") && state.items.find((i) => i.id === item.id)?.owned) {
        return { ok: false, error: "already_owned", balance: state.balance, profileStyle: state.profileStyle };
      }
      if (item.id === "daily_extra") {
        const todaysBuys = await db.select({ id: storePurchases.id }).from(storePurchases).where(and(eq(storePurchases.userId, user.id), eq(storePurchases.itemId, "daily_extra"), eq(storePurchases.localDate, args.today)));
        if (todaysBuys.length >= DAILY_EXTRA_MAX_PER_DAY) {
          return { ok: false, error: "daily_extra_limit", balance: state.balance, profileStyle: state.profileStyle };
        }
      }
      if (item.id === "points_boost") {
        const todaysBuys = await db.select({ id: storePurchases.id }).from(storePurchases).where(and(eq(storePurchases.userId, user.id), eq(storePurchases.itemId, "points_boost"), eq(storePurchases.localDate, args.today)));
        if (todaysBuys.length >= POINTS_BOOST_MAX_PER_DAY) {
          return { ok: false, error: "points_boost_limit", balance: state.balance, profileStyle: state.profileStyle };
        }
      }
      if (item.id === "streak_shield") {
        const held = await db.select({ id: storePurchases.id }).from(storePurchases).where(and(eq(storePurchases.userId, user.id), eq(storePurchases.itemId, "streak_shield"), eq(storePurchases.used, 0)));
        if (held.length >= STREAK_SHIELD_MAX_HELD) {
          return { ok: false, error: "streak_shield_limit", balance: state.balance, profileStyle: state.profileStyle };
        }
      }
      if (state.balance < item.cost) {
        return { ok: false, error: "insufficient_points", balance: state.balance, profileStyle: state.profileStyle };
      }
      await db.insert(storePurchases).values({
        userId: user.id,
        itemId: item.id,
        cost: item.cost,
        localDate: item.kind === "consumable" ? args.today : null,
        used: 0
      });
      let profileStyle = user.profileStyle ?? null;
      if (item.kind === "style") {
        profileStyle = item.id.replace(/^style_/, "");
        await db.update(users).set({ profileStyle }).where(eq(users.id, user.id));
      }
      ctx.invalidateQueries();
      return { ok: true, error: null, balance: state.balance - item.cost, profileStyle };
    }
  }),
  equipProfileStyle: defineAction({
    description: "Equips a points-store profile style the account owns (style = ocean / forest / sunset / royal / sky / lavender / rose / emerald / crimson / coffee / midnight), or clears it with null for the default look. Errors: 'not_owned' for a style never bought. An admin-role account may equip any style (the admin unlock: everything in the store is open to the admin, with no purchase and no points change).",
    request: object({
      token: string2().min(10).max(120),
      style: _enum(["ocean", "sunset", "royal", "forest", "sky", "lavender", "rose", "emerald", "crimson", "coffee", "midnight"]).nullable()
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), profileStyle: string2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", profileStyle: null };
      const db = ctx.db();
      if (args.style !== null && user.role !== "admin") {
        const owned = await db.select({ id: storePurchases.id }).from(storePurchases).where(and(eq(storePurchases.userId, user.id), eq(storePurchases.itemId, `style_${args.style}`))).limit(1);
        if (!owned[0])
          return { ok: false, error: "not_owned", profileStyle: user.profileStyle ?? null };
      }
      await db.update(users).set({ profileStyle: args.style }).where(eq(users.id, user.id));
      ctx.invalidateQueries();
      return { ok: true, error: null, profileStyle: args.style };
    }
  }),
  startPlacement: defineAction({
    description: "Starts one subject's placement quiz for the signed-in student: 8 questions sampled from the subject's bank with a fresh seed. The response carries the questions (text, options and each question's topic) WITHOUT the answers \u2014 grading happens server-side in submitPlacement from the same seed.",
    privileged: [PrivilegedContracts.sampleBankTopics],
    request: object({
      token: string2().min(10).max(120),
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/)
    }),
    response: object({
      bankId: string2(),
      seed: number2(),
      questions: array(object({ q: string2(), options: array(string2()), topic: string2().nullable() }))
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const seedBytes = new Uint8Array(4);
      crypto.getRandomValues(seedBytes);
      const seed = (seedBytes[0] << 24 | seedBytes[1] << 16 | seedBytes[2] << 8 | seedBytes[3]) >>> 0;
      const result = await ctx.executePrivileged(PrivilegedContracts.sampleBankTopics, {
        bankId: args.bankId,
        count: PLACEMENT_QUESTION_COUNT,
        seed
      });
      return {
        bankId: args.bankId,
        seed,
        questions: result.questions.map((q) => ({ q: q.q, options: q.options, topic: q.topic }))
      };
    }
  }),
  submitPlacement: defineAction({
    description: "Grades a placement quiz server-side (the answer key is re-derived from the bank + seed), stores the result on the student's account, and returns the level (beginner / foundation / good / advanced), the score, and the topics to focus on \u2014 the bank's own topics where the student missed questions, worst first.",
    privileged: [PrivilegedContracts.sampleBankTopics],
    request: object({
      token: string2().min(10).max(120),
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      seed: number2().int().min(0),
      answers: array(number2().int().min(-1).max(10)).min(1).max(PLACEMENT_QUESTION_COUNT)
    }),
    response: object({
      total: number2(),
      correct: number2(),
      scorePct: number2(),
      level: _enum(["beginner", "foundation", "good", "advanced"]),
      weakTopics: array(string2()),
      perTopic: array(object({ topic: string2(), correct: number2(), total: number2() }))
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const result = await ctx.executePrivileged(PrivilegedContracts.sampleBankTopics, {
        bankId: args.bankId,
        count: PLACEMENT_QUESTION_COUNT,
        seed: args.seed
      });
      const questions = result.questions.slice(0, args.answers.length);
      let correct = 0;
      const topicAgg = new Map;
      questions.forEach((q, i) => {
        const isRight = args.answers[i] === q.answer;
        if (isRight)
          correct++;
        if (q.topic) {
          const cur = topicAgg.get(q.topic) ?? { correct: 0, total: 0 };
          cur.total++;
          if (isRight)
            cur.correct++;
          topicAgg.set(q.topic, cur);
        }
      });
      const total = questions.length;
      const scorePct = total > 0 ? Math.round(correct / total * 1000) / 10 : 0;
      const level = placementLevelFor(scorePct);
      const perTopic = [...topicAgg.entries()].map(([topic, v]) => ({ topic, correct: v.correct, total: v.total })).sort((a, b) => a.correct / a.total - b.correct / b.total || b.total - a.total);
      const weakTopics = perTopic.filter((p) => p.correct / p.total < 0.7).map((p) => p.topic).slice(0, 4);
      const grade = args.bankId.split("-")[0] ?? "";
      const subject = args.bankId.split("-").slice(1).join("-");
      const stage = grade.replace(/[0-9]/g, "");
      const db = ctx.db();
      await db.insert(placementResults).values({
        userId: user.id,
        bankId: args.bankId,
        stage,
        grade,
        subject,
        total,
        correct,
        scorePct,
        level,
        weakTopics: JSON.stringify(weakTopics)
      });
      ctx.invalidateQueries();
      return { total, correct, scorePct, level, weakTopics, perTopic };
    }
  }),
  getPlacement: defineAction({
    description: "Returns the signed-in student's placement results: the latest result per subject bank (level, score, focus topics, date), which drives the 'start here / focus on this' recommendations.",
    request: object({ token: string2().min(10).max(120) }),
    response: object({
      results: array(object({
        bankId: string2(),
        stage: string2(),
        grade: string2(),
        subject: string2(),
        total: number2(),
        correct: number2(),
        scorePct: number2(),
        level: _enum(["beginner", "foundation", "good", "advanced"]),
        weakTopics: array(string2()),
        createdAt: string2()
      }))
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { results: [] };
      const db = ctx.db();
      const rows = await db.select().from(placementResults).where(eq(placementResults.userId, user.id)).orderBy(desc(placementResults.id));
      const latest = new Map;
      for (const r of rows) {
        if (!latest.has(r.bankId))
          latest.set(r.bankId, r);
      }
      return {
        results: [...latest.values()].map((r) => {
          let weakTopics = [];
          try {
            const parsed = JSON.parse(r.weakTopics);
            if (Array.isArray(parsed))
              weakTopics = parsed.filter((x) => typeof x === "string");
          } catch {
            weakTopics = [];
          }
          return {
            bankId: r.bankId,
            stage: r.stage,
            grade: r.grade,
            subject: r.subject,
            total: r.total,
            correct: r.correct,
            scorePct: r.scorePct,
            level: ["beginner", "foundation", "good", "advanced"].includes(r.level) ? r.level : "beginner",
            weakTopics,
            createdAt: r.createdAt.toISOString()
          };
        })
      };
    }
  }),
  recordFocusSession: defineAction({
    description: "Records one completed 25-minute focus (Pomodoro) session for the signed-in student: the 25 minutes land in the student's usage time for the day, and the session earns bonus points in the shared points pool (+10, at most 4 rewarded sessions per day) saved as a 'focus' game result.",
    privileged: [PrivilegedContracts.supabaseSyncGameResult],
    request: object({
      token: string2().min(10).max(120),
      localDate: string2().regex(/^\d{4}-\d{2}-\d{2}$/)
    }),
    response: object({
      pointsAwarded: number2(),
      sessionsToday: number2(),
      usageMinutesToday: number2(),
      totalPoints: number2()
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const db = ctx.db();
      const todays = await db.select({ id: gameResults.id }).from(gameResults).where(and(eq(gameResults.userId, user.id), eq(gameResults.gameType, "focus"), eq(gameResults.localDate, args.localDate)));
      const sessionsToday = todays.length + 1;
      const pointsAwarded = todays.length < FOCUS_MAX_REWARDED_PER_DAY ? FOCUS_SESSION_POINTS : 0;
      await db.insert(gameResults).values({
        userId: user.id,
        gameType: "focus",
        bankId: "focus",
        stage: user.stage ?? "",
        grade: user.grade ?? "",
        subject: "",
        points: pointsAwarded,
        correct: 1,
        total: 1,
        durationSec: FOCUS_SESSION_MINUTES * 60,
        localDate: args.localDate,
        dailyBonus: 0,
        ref: null
      });
      const usageRow = await db.select().from(usageMinutes).where(and(eq(usageMinutes.userId, user.id), eq(usageMinutes.localDate, args.localDate))).limit(1);
      if (usageRow[0]) {
        await db.update(usageMinutes).set({ minutes: Math.min(1440, usageRow[0].minutes + FOCUS_SESSION_MINUTES), updatedAt: new Date }).where(eq(usageMinutes.id, usageRow[0].id));
      } else {
        await db.insert(usageMinutes).values({
          userId: user.id,
          localDate: args.localDate,
          minutes: FOCUS_SESSION_MINUTES
        });
      }
      if (pointsAwarded > 0 && user.supabaseId) {
        try {
          await ctx.executePrivileged(PrivilegedContracts.supabaseSyncGameResult, {
            supabaseUserId: user.supabaseId,
            game: "focus",
            points: pointsAwarded
          });
        } catch {}
      }
      const usageToday = await db.select({ minutes: usageMinutes.minutes }).from(usageMinutes).where(and(eq(usageMinutes.userId, user.id), eq(usageMinutes.localDate, args.localDate)));
      ctx.invalidateQueries();
      return {
        pointsAwarded,
        sessionsToday,
        usageMinutesToday: usageToday.reduce((s, r) => s + r.minutes, 0),
        totalPoints: await totalGamePoints(ctx, user.id)
      };
    }
  }),
  getTopicScript: defineAction({
    description: "Returns the short spoken explanation script for one topic of one subject bank (~1\u20132 minutes when read aloud), composed only from that topic's own questions' explanations, plus the fact count and an estimated listening time in minutes. Also returns the script's segments \u2014 the questions behind each fact, in order (question, correct answer, full explanation, cleaned spoken fact) \u2014 so the client can show them as organized cards and highlight each question while its explanation is being spoken.",
    privileged: [PrivilegedContracts.topicScript],
    request: object({
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      topic: string2().min(1).max(120)
    }),
    response: object({
      script: string2(),
      facts: number2(),
      minutes: number2(),
      segments: array(object({
        q: string2(),
        answer: string2(),
        why: string2(),
        fact: string2()
      }))
    }),
    async handler(ctx, args) {
      const result = await ctx.executePrivileged(PrivilegedContracts.topicScript, {
        bankId: args.bankId,
        topic: args.topic
      });
      return {
        script: result.script,
        facts: result.facts,
        minutes: Math.max(1, Math.round(result.chars / 750)),
        segments: result.segments
      };
    }
  }),
  getSegmentAudio: defineAction({
    description: "Returns a playable audio URL for ONE segment (one explained question) of a topic's audio explanation, voiced by the platform's natural production voice \u2014 never the device synthesizer. The segment is recomputed server-side from the bank (the client names only the bank, topic and segment index, so arbitrary text can never be synthesized), and the MP3 is cached in blob storage under a hash of the exact fact text, so a segment is synthesized once and then served instantly to every student.",
    privileged: [PrivilegedContracts.topicScript, PrivilegedContracts.synthesizeSpeech],
    request: object({
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      topic: string2().min(1).max(120),
      index: number2().int().min(0).max(40)
    }),
    response: object({
      ok: boolean2(),
      url: string2().nullable()
    }),
    async handler(ctx, args) {
      const script = await ctx.executePrivileged(PrivilegedContracts.topicScript, {
        bankId: args.bankId,
        topic: args.topic
      });
      const seg = script.segments[args.index];
      if (!seg)
        return { ok: false, url: null };
      const key = `audio/v1/${await sha256Hex(seg.fact)}.mp3`;
      if (!await ctx.blobs.head(key)) {
        const res = await ctx.executePrivileged(PrivilegedContracts.synthesizeSpeech, {
          text: seg.fact,
          language: "ar"
        });
        if (!res.ok || !res.audioBase64)
          return { ok: false, url: null };
        const bin = atob(res.audioBase64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0;i < bin.length; i++)
          bytes[i] = bin.charCodeAt(i);
        await ctx.blobs.put(key, bytes, { contentType: "audio/mpeg" });
      }
      return { ok: true, url: await ctx.blobs.getUrl(key) };
    }
  }),
  getQuestionAudio: defineAction({
    description: "Read-aloud for ONE question of a running exam or practice sitting (\u0642\u0631\u0627\u0621\u0629 \u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0628\u0635\u0648\u062A \u0639\u0627\u0644\u064D): returns a playable audio URL for one chunk of that question spoken by the platform's natural production voice \u2014 the question text followed by its choices, never the correct answer or the explanation. The question is re-derived on the server from the sitting's own sampling inputs (bankId, seed, count, optional topic, question index \u2014 exactly the inputs startExam sampled with), so the client names coordinates only and arbitrary text can never be synthesized. The voice language follows the question's own script (Arabic questions in Arabic, English/foreign-language ones in English). The spoken text is split into chunks for a fast start (the client asks for part 0, 1, \u2026 up to total-1), and every chunk's MP3 is cached in blob storage under a hash of its exact text, so a question is synthesized once and then served instantly to every student. Signed-in accounts only.",
    privileged: [PrivilegedContracts.sampleBank, PrivilegedContracts.synthesizeSpeech],
    request: object({
      token: tokenField,
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      seed: number2().int().min(0),
      count: number2().int().min(1).max(200),
      topic: string2().min(1).max(120).optional(),
      index: number2().int().min(0).max(199),
      part: number2().int().min(0).max(23)
    }),
    response: object({
      ok: boolean2(),
      url: string2().nullable(),
      total: number2()
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, url: null, total: 0 };
      const sampled = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
        bankId: args.bankId,
        count: args.count,
        seed: args.seed,
        topic: args.topic
      });
      const q = sampled.questions[args.index];
      if (!q)
        return { ok: false, url: null, total: 0 };
      const speech = questionSpeech(q);
      const chunks = splitSpeechChunks(speech.text);
      const chunk = chunks[args.part];
      if (!chunk)
        return { ok: false, url: null, total: chunks.length };
      const key = `audio/question/v1/${speech.lang}/${await sha256Hex(chunk)}.mp3`;
      if (!await ctx.blobs.head(key)) {
        const res = await ctx.executePrivileged(PrivilegedContracts.synthesizeSpeech, {
          text: chunk,
          language: speech.lang
        });
        if (!res.ok || !res.audioBase64)
          return { ok: false, url: null, total: chunks.length };
        const bin = atob(res.audioBase64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0;i < bin.length; i++)
          bytes[i] = bin.charCodeAt(i);
        await ctx.blobs.put(key, bytes, { contentType: "audio/mpeg" });
      }
      return { ok: true, url: await ctx.blobs.getUrl(key), total: chunks.length };
    }
  }),
  createDuel: defineAction({
    description: "Creates a live duel on one subject bank for the signed-in account and returns its shareable 6-character code and id. The duel waits in 'waiting' status until another student joins with the code. Any still-waiting duels the host created earlier are cancelled.",
    privileged: [PrivilegedContracts.sampleBank],
    request: object({
      token: string2().min(10).max(120),
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/)
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), duelId: number2().nullable(), code: string2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", duelId: null, code: null };
      const db = ctx.db();
      await db.update(duels).set({ status: "cancelled" }).where(and(eq(duels.hostUserId, user.id), eq(duels.status, "waiting")));
      const grade = args.bankId.split("-")[0] ?? "";
      const subject = args.bankId.split("-").slice(1).join("-");
      const stage = grade.replace(/[0-9]/g, "");
      const seedBytes = new Uint8Array(4);
      crypto.getRandomValues(seedBytes);
      const seed = (seedBytes[0] << 24 | seedBytes[1] << 16 | seedBytes[2] << 8 | seedBytes[3]) >>> 0;
      const code = await makeDuelCode(ctx);
      const inserted = await db.insert(duels).values({ code, bankId: args.bankId, stage, grade, subject, seed, hostUserId: user.id }).returning({ id: duels.id });
      const row = inserted[0];
      if (!row)
        return { ok: false, error: "server_error", duelId: null, code: null };
      ctx.invalidateQueries();
      return { ok: true, error: null, duelId: row.id, code };
    }
  }),
  joinDuel: defineAction({
    description: "Joins a waiting live duel by its 6-character code as the guest and starts it immediately (status 'active'). Errors: 'unauthorized' (no account), 'duel_not_found', 'duel_own' (the host cannot join their own duel), 'duel_full' (already joined, started, finished or cancelled).",
    request: object({
      token: string2().min(10).max(120),
      code: string2().trim().min(4).max(10)
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), duelId: number2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", duelId: null };
      const db = ctx.db();
      const rows = await db.select().from(duels).where(eq(duels.code, args.code.toUpperCase())).limit(1);
      const duel = rows[0];
      if (!duel)
        return { ok: false, error: "duel_not_found", duelId: null };
      if (duel.hostUserId === user.id)
        return { ok: false, error: "duel_own", duelId: null };
      if (duel.status !== "waiting" || duel.guestUserId !== null)
        return { ok: false, error: "duel_full", duelId: null };
      await db.update(duels).set({ guestUserId: user.id, status: "active", startedAt: new Date }).where(eq(duels.id, duel.id));
      ctx.invalidateQueries();
      return { ok: true, error: null, duelId: duel.id };
    }
  }),
  getDuel: defineAction({
    description: "Returns the full live state of one duel for a participant (host or guest): status, both players' scores/correct/answered counts and avatars, the shared questions (text and options only \u2014 never the answers), the caller's own graded answers, and the winner once finished. Polling this is how the two clients stay in sync; it also closes the duel when both players are done or the 10-minute cap passes.",
    privileged: [PrivilegedContracts.sampleBank, PrivilegedContracts.supabaseSyncGameResult],
    request: object({
      token: string2().min(10).max(120),
      duelId: number2().int().positive()
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), duel: duelStateSchema.nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", duel: null };
      const db = ctx.db();
      const rows = await db.select().from(duels).where(eq(duels.id, args.duelId)).limit(1);
      const duel = rows[0];
      if (!duel || duel.hostUserId !== user.id && duel.guestUserId !== user.id) {
        return { ok: false, error: "duel_not_found", duel: null };
      }
      return { ok: true, error: null, duel: await toDuelState(ctx, duel, user) };
    }
  }),
  submitDuelAnswer: defineAction({
    description: "Grades one duel answer server-side (the answer key is re-derived from the duel's bank + seed): a correct answer earns 100 points plus a speed bonus of up to 50 that fades across the 15-second question limit; a wrong answer or a timeout (chosen = -1) earns 0. Each question can be answered once per player \u2014 a repeat submission returns the original grading. When this answer completes both players' sets, the duel finishes and the winner is decided (score, then correct count, then total answer time).",
    privileged: [PrivilegedContracts.sampleBank, PrivilegedContracts.supabaseSyncGameResult],
    request: object({
      token: string2().min(10).max(120),
      duelId: number2().int().positive(),
      qIndex: number2().int().min(0).max(DUEL_QUESTION_COUNT - 1),
      chosen: number2().int().min(-1).max(3),
      elapsedMs: number2().int().min(0).max(60000)
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      correct: boolean2().nullable(),
      correctAnswer: number2().nullable(),
      points: number2(),
      myScore: number2(),
      myAnswered: number2(),
      duelFinished: boolean2(),
      winner: _enum(["me", "opponent", "draw"]).nullable()
    }),
    async handler(ctx, args) {
      const fail = { ok: false, correct: null, correctAnswer: null, points: 0, myScore: 0, myAnswered: 0, duelFinished: false, winner: null };
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ...fail, error: "unauthorized" };
      const db = ctx.db();
      const rows = await db.select().from(duels).where(eq(duels.id, args.duelId)).limit(1);
      const duel = rows[0];
      if (!duel || duel.hostUserId !== user.id && duel.guestUserId !== user.id) {
        return { ...fail, error: "duel_not_found" };
      }
      if (duel.status !== "active")
        return { ...fail, error: "duel_not_active" };
      const isHost = duel.hostUserId === user.id;
      const questions = await sampleDuelQuestions(ctx, duel);
      const question = questions[args.qIndex];
      if (!question)
        return { ...fail, error: "duel_not_found" };
      const elapsedMs = Math.max(0, Math.min(args.elapsedMs, DUEL_QUESTION_SECONDS * 1000 + 5000));
      const existing = await db.select().from(duelAnswers).where(and(eq(duelAnswers.duelId, duel.id), eq(duelAnswers.userId, user.id), eq(duelAnswers.qIndex, args.qIndex))).limit(1);
      if (existing[0]) {
        const cur = await finishDuelIfDone(ctx, duel);
        return {
          ok: true,
          error: null,
          correct: existing[0].correct === 1,
          correctAnswer: question.answer,
          points: existing[0].points,
          myScore: isHost ? cur.hostScore : cur.guestScore,
          myAnswered: isHost ? cur.hostAnswered : cur.guestAnswered,
          duelFinished: cur.status === "finished",
          winner: cur.status !== "finished" ? null : cur.winnerUserId === null ? "draw" : cur.winnerUserId === user.id ? "me" : "opponent"
        };
      }
      const correct = args.chosen === question.answer;
      const points = duelPointsFor(correct, elapsedMs);
      await db.insert(duelAnswers).values({
        duelId: duel.id,
        userId: user.id,
        qIndex: args.qIndex,
        chosen: args.chosen,
        correct: correct ? 1 : 0,
        points,
        elapsedMs
      });
      const patch = isHost ? { hostScore: duel.hostScore + points, hostCorrect: duel.hostCorrect + (correct ? 1 : 0), hostAnswered: duel.hostAnswered + 1 } : { guestScore: duel.guestScore + points, guestCorrect: duel.guestCorrect + (correct ? 1 : 0), guestAnswered: duel.guestAnswered + 1 };
      await db.update(duels).set(patch).where(eq(duels.id, duel.id));
      const updatedRows = await db.select().from(duels).where(eq(duels.id, duel.id)).limit(1);
      const updated = updatedRows[0] ?? duel;
      const finished = await finishDuelIfDone(ctx, updated);
      ctx.invalidateQueries();
      return {
        ok: true,
        error: null,
        correct,
        correctAnswer: question.answer,
        points,
        myScore: isHost ? finished.hostScore : finished.guestScore,
        myAnswered: isHost ? finished.hostAnswered : finished.guestAnswered,
        duelFinished: finished.status === "finished",
        winner: finished.status !== "finished" ? null : finished.winnerUserId === null ? "draw" : finished.winnerUserId === user.id ? "me" : "opponent"
      };
    }
  }),
  leaveDuel: defineAction({
    description: "Leaves a duel: a host leaving a still-waiting duel cancels it; a player leaving an active duel forfeits \u2014 the duel finishes at once with the other player as winner, whatever the current score. Leaving a finished/cancelled duel is a no-op.",
    privileged: [PrivilegedContracts.supabaseSyncGameResult],
    request: object({
      token: string2().min(10).max(120),
      duelId: number2().int().positive()
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized" };
      const db = ctx.db();
      const rows = await db.select().from(duels).where(eq(duels.id, args.duelId)).limit(1);
      const duel = rows[0];
      if (!duel || duel.hostUserId !== user.id && duel.guestUserId !== user.id) {
        return { ok: false, error: "duel_not_found" };
      }
      if (duel.status === "waiting") {
        await db.update(duels).set({ status: "cancelled" }).where(eq(duels.id, duel.id));
      } else if (duel.status === "active") {
        const winner = duel.hostUserId === user.id ? duel.guestUserId : duel.hostUserId;
        const finishedAt = new Date;
        await db.update(duels).set({ status: "finished", winnerUserId: winner, finishedAt }).where(eq(duels.id, duel.id));
        await awardDuelPoints(ctx, { ...duel, status: "finished", winnerUserId: winner, finishedAt });
      }
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  getDuelHistory: defineAction({
    description: "Returns the signed-in account's most recent finished live duels (up to 10): subject, grade, both scores, the opponent's name and whether the caller won, lost or drew \u2014 plus the caller's total duel wins, which feed the duel-champion certificate.",
    request: object({ token: tokenField }),
    response: object({
      duels: array(object({
        id: number2(),
        subject: string2(),
        grade: string2(),
        myScore: number2(),
        opponentScore: number2(),
        opponentName: string2(),
        result: _enum(["win", "loss", "draw"]),
        finishedAt: string2().nullable()
      })),
      wins: number2(),
      openDuelId: number2().nullable()
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { duels: [], wins: 0, openDuelId: null };
      const db = ctx.db();
      const rows = await db.select().from(duels).where(eq(duels.status, "finished")).orderBy(desc(duels.id));
      const mine = rows.filter((d) => d.hostUserId === user.id || d.guestUserId === user.id);
      const openRows = await db.select({ id: duels.id, hostUserId: duels.hostUserId, guestUserId: duels.guestUserId, status: duels.status }).from(duels).orderBy(desc(duels.id));
      const openDuel = openRows.find((d) => (d.status === "waiting" || d.status === "active") && (d.hostUserId === user.id || d.guestUserId === user.id));
      const userRows = await db.select({ id: users.id, name: users.name }).from(users);
      const nameOf = new Map(userRows.map((u) => [u.id, u.name]));
      return {
        openDuelId: openDuel?.id ?? null,
        wins: mine.filter((d) => d.winnerUserId === user.id).length,
        duels: mine.slice(0, 10).map((d) => {
          const isHost = d.hostUserId === user.id;
          const oppId = isHost ? d.guestUserId : d.hostUserId;
          return {
            id: d.id,
            subject: d.subject,
            grade: d.grade,
            myScore: isHost ? d.hostScore : d.guestScore,
            opponentScore: isHost ? d.guestScore : d.hostScore,
            opponentName: oppId !== null ? nameOf.get(oppId) ?? "" : "",
            result: d.winnerUserId === null ? "draw" : d.winnerUserId === user.id ? "win" : "loss",
            finishedAt: d.finishedAt ? d.finishedAt.toISOString() : null
          };
        })
      };
    }
  }),
  createWordRace: defineAction({
    description: "Creates a live word race for the signed-in account and returns its shareable 6-character code and id. visibility 'code' (default) keeps it private to the code; 'public' also lists it in the open-races lobby. The race waits in 'waiting' status until another student joins. Any still-waiting races the host created earlier are cancelled.",
    request: object({
      token: tokenField,
      visibility: _enum(["code", "public"]).optional()
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), raceId: number2().nullable(), code: string2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", raceId: null, code: null };
      const db = ctx.db();
      await db.update(wordRaces).set({ status: "cancelled" }).where(and(eq(wordRaces.hostUserId, user.id), eq(wordRaces.status, "waiting")));
      const code = await makeWordRaceCode(ctx);
      const inserted = await db.insert(wordRaces).values({ code, seed: randomRaceSeed(), visibility: args.visibility ?? "code", hostUserId: user.id }).returning({ id: wordRaces.id });
      const row = inserted[0];
      if (!row)
        return { ok: false, error: "server_error", raceId: null, code: null };
      ctx.invalidateQueries();
      return { ok: true, error: null, raceId: row.id, code };
    }
  }),
  quickWordRace: defineAction({
    description: "Pairs the signed-in student into a word race immediately: resumes their own waiting public race if they have one, otherwise joins the oldest waiting public race hosted by another student (the race starts at once), otherwise creates a new public waiting race for them.",
    request: object({ token: tokenField }),
    response: object({ ok: boolean2(), error: string2().nullable(), raceId: number2().nullable(), joined: boolean2() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", raceId: null, joined: false };
      const db = ctx.db();
      const waiting = await db.select().from(wordRaces).where(and(eq(wordRaces.status, "waiting"), eq(wordRaces.visibility, "public"))).orderBy(wordRaces.id);
      const fresh = [];
      for (const r of waiting)
        fresh.push(await finishWordRaceIfDone(ctx, r));
      const live = fresh.filter((r) => r.status === "waiting");
      const mine = live.find((r) => r.hostUserId === user.id);
      if (mine)
        return { ok: true, error: null, raceId: mine.id, joined: false };
      const other = live.find((r) => r.hostUserId !== user.id);
      if (other) {
        await db.update(wordRaces).set({ guestUserId: user.id, status: "active", startedAt: new Date }).where(eq(wordRaces.id, other.id));
        ctx.invalidateQueries();
        return { ok: true, error: null, raceId: other.id, joined: true };
      }
      const code = await makeWordRaceCode(ctx);
      const inserted = await db.insert(wordRaces).values({ code, seed: randomRaceSeed(), visibility: "public", hostUserId: user.id }).returning({ id: wordRaces.id });
      const row = inserted[0];
      if (!row)
        return { ok: false, error: "server_error", raceId: null, joined: false };
      ctx.invalidateQueries();
      return { ok: true, error: null, raceId: row.id, joined: false };
    }
  }),
  joinWordRace: defineAction({
    description: "Joins a waiting word race by its 6-character code as the guest and starts it immediately (status 'active'). Errors: 'unauthorized', 'race_not_found', 'race_own', 'race_full'.",
    request: object({
      token: tokenField,
      code: string2().trim().min(4).max(8)
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), raceId: number2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", raceId: null };
      const db = ctx.db();
      const rows = await db.select().from(wordRaces).where(eq(wordRaces.code, args.code.toUpperCase())).limit(1);
      const race = rows[0];
      if (!race)
        return { ok: false, error: "race_not_found", raceId: null };
      if (race.hostUserId === user.id)
        return { ok: false, error: "race_own", raceId: null };
      const fresh = await finishWordRaceIfDone(ctx, race);
      if (fresh.status !== "waiting" || fresh.guestUserId !== null)
        return { ok: false, error: "race_full", raceId: null };
      await db.update(wordRaces).set({ guestUserId: user.id, status: "active", startedAt: new Date }).where(eq(wordRaces.id, race.id));
      ctx.invalidateQueries();
      return { ok: true, error: null, raceId: race.id };
    }
  }),
  listOpenWordRaces: defineAction({
    description: "Lists the open-races lobby: waiting public word races (newest first, max 20, stale ones settled on read) with the host's name and avatar. The caller's own entries are flagged so the UI can show them as waiting challenges instead of joinable ones.",
    request: object({ token: tokenField }),
    response: object({
      ok: boolean2(),
      races: array(object({
        id: number2(),
        hostName: string2(),
        hostAvatarPreset: string2().nullable(),
        isMine: boolean2(),
        createdAt: string2()
      }))
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, races: [] };
      const db = ctx.db();
      const rows = await db.select().from(wordRaces).where(and(eq(wordRaces.status, "waiting"), eq(wordRaces.visibility, "public"))).orderBy(desc(wordRaces.id)).limit(30);
      const races = [];
      for (const r of rows) {
        const fresh = await finishWordRaceIfDone(ctx, r);
        if (fresh.status !== "waiting")
          continue;
        const host = await userRowById(ctx, fresh.hostUserId);
        if (!host)
          continue;
        races.push({
          id: fresh.id,
          hostName: host.name,
          hostAvatarPreset: host.avatarPreset,
          isMine: fresh.hostUserId === user.id,
          createdAt: fresh.createdAt.toISOString()
        });
        if (races.length >= 20)
          break;
      }
      return { ok: true, races };
    }
  }),
  joinOpenWordRace: defineAction({
    description: "Joins a waiting public word race from the open-races lobby by its id and starts it immediately. Errors: 'unauthorized', 'race_not_found', 'race_own', 'race_full'.",
    request: object({
      token: tokenField,
      raceId: number2().int().positive()
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), raceId: number2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", raceId: null };
      const db = ctx.db();
      const rows = await db.select().from(wordRaces).where(eq(wordRaces.id, args.raceId)).limit(1);
      const race = rows[0];
      if (!race)
        return { ok: false, error: "race_not_found", raceId: null };
      if (race.hostUserId === user.id)
        return { ok: false, error: "race_own", raceId: null };
      const fresh = await finishWordRaceIfDone(ctx, race);
      if (fresh.status !== "waiting" || fresh.guestUserId !== null)
        return { ok: false, error: "race_full", raceId: null };
      await db.update(wordRaces).set({ guestUserId: user.id, status: "active", startedAt: new Date }).where(eq(wordRaces.id, race.id));
      ctx.invalidateQueries();
      return { ok: true, error: null, raceId: race.id };
    }
  }),
  getWordRace: defineAction({
    description: "Returns the full live state of one word race for a participant (host or guest): status, both players' scores/correct/answered counts and avatars, the shared rounds (prompt word, direction and options \u2014 never which option is correct), the caller's own graded answers, and the winner once finished. Polling this is how the two clients stay in sync; it also closes the race when both players are done or the 5-minute cap passes, and cancels a waiting race older than 30 minutes.",
    request: object({
      token: tokenField,
      raceId: number2().int().positive()
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), race: wordRaceStateSchema.nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", race: null };
      const db = ctx.db();
      const rows = await db.select().from(wordRaces).where(eq(wordRaces.id, args.raceId)).limit(1);
      const race = rows[0];
      if (!race || race.hostUserId !== user.id && race.guestUserId !== user.id) {
        return { ok: false, error: "race_not_found", race: null };
      }
      return { ok: true, error: null, race: await toWordRaceState(ctx, race, user) };
    }
  }),
  submitWordRaceAnswer: defineAction({
    description: "Grades one word-race answer server-side (the answer key is re-derived from the race's seed): a correct answer earns 100 points plus a speed bonus of up to 50 that fades across the 10-second round limit; a wrong answer or a timeout (chosen = -1) earns 0. Each round can be answered once per player \u2014 a repeat submission returns the original grading. When this answer completes both players' rounds, the race finishes and the winner is decided (score, then correct count, then total answer time).",
    privileged: [PrivilegedContracts.supabaseSyncGameResult],
    request: object({
      token: tokenField,
      raceId: number2().int().positive(),
      qIndex: number2().int().min(0).max(WORD_RACE_COUNT - 1),
      chosen: number2().int().min(-1).max(3),
      elapsedMs: number2().int().min(0).max(120000)
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      correct: boolean2().nullable(),
      correctAnswer: number2().nullable(),
      points: number2(),
      myScore: number2(),
      myAnswered: number2(),
      raceFinished: boolean2(),
      winner: _enum(["me", "opponent", "draw"]).nullable()
    }),
    async handler(ctx, args) {
      const fail = { ok: false, correct: null, correctAnswer: null, points: 0, myScore: 0, myAnswered: 0, raceFinished: false, winner: null };
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ...fail, error: "unauthorized" };
      const db = ctx.db();
      const rows = await db.select().from(wordRaces).where(eq(wordRaces.id, args.raceId)).limit(1);
      const race = rows[0];
      if (!race || race.hostUserId !== user.id && race.guestUserId !== user.id) {
        return { ...fail, error: "race_not_found" };
      }
      if (race.status !== "active")
        return { ...fail, error: "race_not_active" };
      const isHost = race.hostUserId === user.id;
      const rounds = wordRaceRounds(race.seed);
      const round = rounds[args.qIndex];
      if (!round)
        return { ...fail, error: "race_not_found" };
      const elapsedMs = Math.max(0, Math.min(args.elapsedMs, WORD_RACE_SECONDS * 1000 + 5000));
      const existing = await db.select().from(wordRaceAnswers).where(and(eq(wordRaceAnswers.raceId, race.id), eq(wordRaceAnswers.userId, user.id), eq(wordRaceAnswers.qIndex, args.qIndex))).limit(1);
      if (existing[0]) {
        const cur = await finishWordRaceIfDone(ctx, race);
        return {
          ok: true,
          error: null,
          correct: existing[0].correct === 1,
          correctAnswer: round.answer,
          points: existing[0].points,
          myScore: isHost ? cur.hostScore : cur.guestScore,
          myAnswered: isHost ? cur.hostAnswered : cur.guestAnswered,
          raceFinished: cur.status === "finished",
          winner: cur.status !== "finished" ? null : cur.winnerUserId === null ? "draw" : cur.winnerUserId === user.id ? "me" : "opponent"
        };
      }
      const correct = args.chosen === round.answer;
      const points = wordRacePointsFor(correct, elapsedMs);
      await db.insert(wordRaceAnswers).values({
        raceId: race.id,
        userId: user.id,
        qIndex: args.qIndex,
        chosen: args.chosen,
        correct: correct ? 1 : 0,
        points,
        elapsedMs
      });
      const myRows = await db.select().from(wordRaceAnswers).where(and(eq(wordRaceAnswers.raceId, race.id), eq(wordRaceAnswers.userId, user.id)));
      const agg = {
        score: myRows.reduce((s, a) => s + a.points, 0),
        correct: myRows.reduce((s, a) => s + a.correct, 0),
        answered: myRows.length
      };
      const patch = isHost ? { hostScore: agg.score, hostCorrect: agg.correct, hostAnswered: agg.answered } : { guestScore: agg.score, guestCorrect: agg.correct, guestAnswered: agg.answered };
      await db.update(wordRaces).set(patch).where(eq(wordRaces.id, race.id));
      const updatedRows = await db.select().from(wordRaces).where(eq(wordRaces.id, race.id)).limit(1);
      const updated = updatedRows[0] ?? race;
      const finished = await finishWordRaceIfDone(ctx, updated);
      ctx.invalidateQueries();
      return {
        ok: true,
        error: null,
        correct,
        correctAnswer: round.answer,
        points,
        myScore: isHost ? finished.hostScore : finished.guestScore,
        myAnswered: isHost ? finished.hostAnswered : finished.guestAnswered,
        raceFinished: finished.status === "finished",
        winner: finished.status !== "finished" ? null : finished.winnerUserId === null ? "draw" : finished.winnerUserId === user.id ? "me" : "opponent"
      };
    }
  }),
  leaveWordRace: defineAction({
    description: "Leaves a word race: a host leaving a still-waiting race cancels it; a player leaving an active race forfeits \u2014 the race finishes at once with the other player as winner, whatever the current score. Leaving a finished/cancelled race is a no-op.",
    privileged: [PrivilegedContracts.supabaseSyncGameResult],
    request: object({
      token: tokenField,
      raceId: number2().int().positive()
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized" };
      const db = ctx.db();
      const rows = await db.select().from(wordRaces).where(eq(wordRaces.id, args.raceId)).limit(1);
      const race = rows[0];
      if (!race || race.hostUserId !== user.id && race.guestUserId !== user.id) {
        return { ok: false, error: "race_not_found" };
      }
      if (race.status === "waiting") {
        await db.update(wordRaces).set({ status: "cancelled" }).where(eq(wordRaces.id, race.id));
      } else if (race.status === "active") {
        const winner = race.hostUserId === user.id ? race.guestUserId : race.hostUserId;
        const finishedAt = new Date;
        await db.update(wordRaces).set({ status: "finished", winnerUserId: winner, finishedAt }).where(eq(wordRaces.id, race.id));
        await awardWordRacePoints(ctx, { ...race, status: "finished", winnerUserId: winner, finishedAt });
      }
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  getWordRaceHistory: defineAction({
    description: "Returns the signed-in account's most recent finished word races (up to 10): both scores, the opponent's name and whether the caller won, lost or drew \u2014 plus the caller's total race wins and their still-open race (waiting or active), if any, so the client can offer a resume entry.",
    request: object({ token: tokenField }),
    response: object({
      races: array(object({
        id: number2(),
        myScore: number2(),
        opponentScore: number2(),
        opponentName: string2(),
        result: _enum(["win", "loss", "draw"]),
        finishedAt: string2().nullable()
      })),
      wins: number2(),
      openRaceId: number2().nullable()
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { races: [], wins: 0, openRaceId: null };
      const db = ctx.db();
      const rows = await db.select().from(wordRaces).where(eq(wordRaces.status, "finished")).orderBy(desc(wordRaces.id));
      const mine = rows.filter((r) => r.hostUserId === user.id || r.guestUserId === user.id);
      const openRows = await db.select({ id: wordRaces.id, hostUserId: wordRaces.hostUserId, guestUserId: wordRaces.guestUserId, status: wordRaces.status }).from(wordRaces).orderBy(desc(wordRaces.id));
      const openRace = openRows.find((r) => (r.status === "waiting" || r.status === "active") && (r.hostUserId === user.id || r.guestUserId === user.id));
      const userRows = await db.select({ id: users.id, name: users.name }).from(users);
      const nameOf = new Map(userRows.map((u) => [u.id, u.name]));
      return {
        openRaceId: openRace?.id ?? null,
        wins: mine.filter((r) => r.winnerUserId === user.id).length,
        races: mine.slice(0, 10).map((r) => {
          const isHost = r.hostUserId === user.id;
          const oppId = isHost ? r.guestUserId : r.hostUserId;
          return {
            id: r.id,
            myScore: isHost ? r.hostScore : r.guestScore,
            opponentScore: isHost ? r.guestScore : r.hostScore,
            opponentName: oppId !== null ? nameOf.get(oppId) ?? "" : "",
            result: r.winnerUserId === null ? "draw" : r.winnerUserId === user.id ? "win" : "loss",
            finishedAt: r.finishedAt ? r.finishedAt.toISOString() : null
          };
        })
      };
    }
  }),
  recordBoardGameResult: defineAction({
    description: "Records a finished board game played against the computer (chess, Connect Four, tic-tac-toe, checkers, Othello, Gomoku, Mancala, Dots & Boxes, Breakthrough, Ultimate Tic-Tac-Toe, Quoridor or Snakes & Ladders) for the signed-in account and awards its match points into the shared game-points/XP pool. The client reports only the game, the difficulty and the outcome (win/draw/loss); the points are computed on the server from the owner's scheme \u2014 the win follows the difficulty (easy 2, normal 4, hard 10), the draw follows the difficulty (1/2/5), and the loss follows the student's school stage (primary \u22121, preparatory \u22122, secondary \u22125). Returns the points awarded plus the account's new total points and level.",
    privileged: [PrivilegedContracts.supabaseSyncGameResult],
    request: object({
      token: tokenField,
      game: _enum(BOARD_GAME_TYPES),
      difficulty: _enum(["easy", "normal", "hard"]),
      outcome: _enum(["win", "draw", "loss"]),
      durationSec: number2().int().min(0).max(86400),
      localDate: string2().regex(/^\d{4}-\d{2}-\d{2}$/)
    }),
    response: object({ pointsAwarded: number2(), totalPoints: number2(), level: number2() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const points = diffMatchPoints(args.outcome, args.difficulty, user.stage);
      const pointsAwarded = await insertMatchPointsRow(ctx, user, {
        gameType: args.game,
        points,
        outcome: args.outcome,
        bankId: `board:${args.game}`,
        stage: "",
        grade: "",
        subject: "",
        durationSec: args.durationSec,
        localDate: args.localDate,
        ref: null
      });
      const totalPoints = await totalGamePoints(ctx, user.id);
      ctx.invalidateQueries();
      return { pointsAwarded, totalPoints, level: effectiveLevel(user.levelOverride, totalPoints) };
    }
  }),
  createBoardMatch: defineAction({
    description: "Creates an online board-game match (chess, Connect Four, tic-tac-toe, checkers, Othello, Gomoku, Mancala, Dots & Boxes, Breakthrough, Ultimate Tic-Tac-Toe, Quoridor or Snakes & Ladders) for the signed-in account and returns its shareable 6-character code and id. The match waits in 'waiting' status until another student joins with the code. With visibility 'public' the waiting match is also listed in the platform's open-challenges lobby, where any signed-in student can challenge the host. Any still-waiting board matches the host created earlier are cancelled.",
    request: object({
      token: string2().min(10).max(120),
      game: _enum(BOARD_GAME_TYPES),
      visibility: _enum(["code", "public"]).optional()
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), matchId: number2().nullable(), code: string2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", matchId: null, code: null };
      const db = ctx.db();
      await db.update(boardMatches).set({ status: "cancelled" }).where(and(eq(boardMatches.hostUserId, user.id), eq(boardMatches.status, "waiting")));
      const code = await makeBoardCode(ctx);
      const inserted = await db.insert(boardMatches).values({ code, game: args.game, hostUserId: user.id, visibility: args.visibility ?? "code" }).returning({ id: boardMatches.id });
      const row = inserted[0];
      if (!row)
        return { ok: false, error: "server_error", matchId: null, code: null };
      ctx.invalidateQueries();
      return { ok: true, error: null, matchId: row.id, code };
    }
  }),
  joinBoardMatch: defineAction({
    description: "Joins a waiting online board-game match by its 6-character code as the guest and starts it immediately (status 'active'). Errors: 'unauthorized' (no account), 'match_not_found', 'match_own' (the host cannot join their own match), 'match_full' (already joined, started, finished or cancelled).",
    request: object({
      token: string2().min(10).max(120),
      code: string2().trim().min(4).max(10)
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), matchId: number2().nullable(), game: _enum(BOARD_GAME_TYPES).nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", matchId: null, game: null };
      const db = ctx.db();
      const rows = await db.select().from(boardMatches).where(eq(boardMatches.code, args.code.toUpperCase())).limit(1);
      const match = rows[0];
      if (!match)
        return { ok: false, error: "match_not_found", matchId: null, game: null };
      if (match.hostUserId === user.id)
        return { ok: false, error: "match_own", matchId: null, game: null };
      if (match.status !== "waiting" || match.guestUserId !== null)
        return { ok: false, error: "match_full", matchId: null, game: null };
      const now = new Date;
      await db.update(boardMatches).set({ guestUserId: user.id, status: "active", startedAt: now, updatedAt: now }).where(eq(boardMatches.id, match.id));
      ctx.invalidateQueries();
      return { ok: true, error: null, matchId: match.id, game: match.game };
    }
  }),
  getBoardMatch: defineAction({
    description: "Returns the full live state of one online board-game match for a participant (host or guest): status, the game kind, both players' names/avatars, the complete move list (the position is replayed from it by the shared rules module), whose turn it is, the winner once finished, and the game/XP points the match awarded the caller. Polling this is how the two clients stay in sync; it also closes the match when a waiting match is over 30 minutes old (cancelled) or the player to move has been idle over 15 minutes (they lose on time).",
    privileged: [PrivilegedContracts.supabaseSyncGameResult],
    request: object({
      token: string2().min(10).max(120),
      matchId: number2().int().positive()
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), match: boardMatchStateSchema.nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", match: null };
      const db = ctx.db();
      const rows = await db.select().from(boardMatches).where(eq(boardMatches.id, args.matchId)).limit(1);
      const match = rows[0];
      if (!match || match.hostUserId !== user.id && match.guestUserId !== user.id) {
        return { ok: false, error: "match_not_found", match: null };
      }
      return { ok: true, error: null, match: await toBoardMatchState(ctx, match, user) };
    }
  }),
  submitBoardMove: defineAction({
    description: "Plays one move in an active online board-game match. The move is encoded per game (chess 'e2e4'/'e7e8q', Connect Four column '0'-'6', tic-tac-toe cell '0'-'8', checkers path '42-28-14', Othello cell '0'-'63' or 'pass', Gomoku cell '0'-'80', Mancala pit '0'-'5'/'7'-'12', Dots & Boxes edge '0'-'39') and validated server-side against the position replayed from the stored move list: it must be the caller's turn ('not_your_turn') and a fully legal move ('illegal_move'). When the move ends the game (checkmate, stalemate, four in a row, a completed line, a full board, a checkers side with no moves, an Othello board neither side can play on, five Gomoku stones in a row, a finished Mancala store count, a completed Dots & Boxes grid) the match finishes, the winner is recorded, and both players' match points are awarded under the online-match rule (a match between friends awards no points at all; against a non-friend a win pays a flat 10, a draw 5, and a loss \u22121/\u22122/\u22125 by school stage).",
    privileged: [PrivilegedContracts.supabaseSyncGameResult],
    request: object({
      token: string2().min(10).max(120),
      matchId: number2().int().positive(),
      move: string2().trim().min(1).max(40)
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized" };
      const db = ctx.db();
      const rows = await db.select().from(boardMatches).where(eq(boardMatches.id, args.matchId)).limit(1);
      const match = rows[0];
      if (!match || match.hostUserId !== user.id && match.guestUserId !== user.id) {
        return { ok: false, error: "match_not_found" };
      }
      const settled = await settleBoardMatch(ctx, match);
      if (settled.status !== "active")
        return { ok: false, error: "match_not_active" };
      const moves = parseBoardMoves(settled.moves);
      const isHost = settled.hostUserId === user.id;
      const turn = boardSideToMove(settled.game, moves) ?? boardTurnOf(moves.length);
      if (turn === "host" !== isHost)
        return { ok: false, error: "not_your_turn" };
      const applied = boardApplyEncoded(settled.game, moves, args.move);
      if (!applied)
        return { ok: false, error: "illegal_move" };
      const now = new Date;
      if (applied.over) {
        const winnerUserId = applied.winnerSide === "draw" ? null : applied.winnerSide === "host" ? settled.hostUserId : settled.guestUserId;
        await db.update(boardMatches).set({ moves: JSON.stringify(applied.moves), status: "finished", winnerUserId, updatedAt: now, finishedAt: now }).where(eq(boardMatches.id, settled.id));
        await awardBoardMatchPoints(ctx, { ...settled, moves: JSON.stringify(applied.moves), status: "finished", winnerUserId, finishedAt: now });
      } else {
        await db.update(boardMatches).set({ moves: JSON.stringify(applied.moves), updatedAt: now }).where(eq(boardMatches.id, settled.id));
      }
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  leaveBoardMatch: defineAction({
    description: "Leaves an online board-game match: a host leaving a still-waiting match cancels it; a player leaving an active match resigns \u2014 the match finishes at once with the other player as winner and both players' match points are awarded under the online-match rule (a match between friends awards no points at all; against a non-friend a win pays a flat 10, a draw 5, and a loss \u22121/\u22122/\u22125 by school stage). Leaving a finished/cancelled match is a no-op.",
    privileged: [PrivilegedContracts.supabaseSyncGameResult],
    request: object({
      token: string2().min(10).max(120),
      matchId: number2().int().positive()
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized" };
      const db = ctx.db();
      const rows = await db.select().from(boardMatches).where(eq(boardMatches.id, args.matchId)).limit(1);
      const match = rows[0];
      if (!match || match.hostUserId !== user.id && match.guestUserId !== user.id) {
        return { ok: false, error: "match_not_found" };
      }
      if (match.status === "waiting") {
        await db.update(boardMatches).set({ status: "cancelled" }).where(eq(boardMatches.id, match.id));
      } else if (match.status === "active") {
        const winner = match.hostUserId === user.id ? match.guestUserId : match.hostUserId;
        const finishedAt = new Date;
        await db.update(boardMatches).set({ status: "finished", winnerUserId: winner, finishedAt }).where(eq(boardMatches.id, match.id));
        await awardBoardMatchPoints(ctx, { ...match, status: "finished", winnerUserId: winner, finishedAt });
      }
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  getBoardMatchHistory: defineAction({
    description: "Returns the signed-in account's online board-game record: total wins, the most recent finished matches (up to 10: game kind, opponent name, win/loss/draw), and the caller's still-open match (waiting or active) with its game kind, so the client can offer a resume entry.",
    request: object({ token: tokenField }),
    response: object({
      matches: array(object({
        id: number2(),
        game: _enum(BOARD_GAME_TYPES),
        opponentName: string2(),
        result: _enum(["win", "loss", "draw"]),
        finishedAt: string2().nullable()
      })),
      wins: number2(),
      openMatchId: number2().nullable(),
      openMatchGame: _enum(BOARD_GAME_TYPES).nullable()
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { matches: [], wins: 0, openMatchId: null, openMatchGame: null };
      const db = ctx.db();
      const rows = await db.select().from(boardMatches).orderBy(desc(boardMatches.id));
      const mine = rows.filter((m) => m.hostUserId === user.id || m.guestUserId === user.id);
      const finished = mine.filter((m) => m.status === "finished");
      const open = mine.find((m) => m.status === "waiting" || m.status === "active");
      const userRows = await db.select({ id: users.id, name: users.name }).from(users);
      const nameOf = new Map(userRows.map((u) => [u.id, u.name]));
      return {
        wins: finished.filter((m) => m.winnerUserId === user.id).length,
        openMatchId: open?.id ?? null,
        openMatchGame: open?.game ?? null,
        matches: finished.slice(0, 10).map((m) => {
          const oppId = m.hostUserId === user.id ? m.guestUserId : m.hostUserId;
          return {
            id: m.id,
            game: m.game,
            opponentName: oppId !== null ? nameOf.get(oppId) ?? "" : "",
            result: m.winnerUserId === null ? "draw" : m.winnerUserId === user.id ? "win" : "loss",
            finishedAt: m.finishedAt ? m.finishedAt.toISOString() : null
          };
        })
      };
    }
  }),
  quickBoardMatch: defineAction({
    description: "Finds the signed-in account an online opponent on the platform for one board game (chess, Connect Four, tic-tac-toe, checkers, Othello, Gomoku, Mancala or Dots & Boxes): if the caller already has a waiting public match for the game it is returned unchanged (matched=false); otherwise the oldest waiting public match hosted by another student is joined and starts at once (matched=true); if nobody is waiting, a new public waiting match is created for the caller (matched=false) and appears in the open-challenges lobby until another student joins it. Finished matches award points under the online-match rule: no points at all when the two players are friends; against a non-friend a win pays a flat 10, a draw 5, and a loss \u22121/\u22122/\u22125 by school stage.",
    request: object({
      token: string2().min(10).max(120),
      game: _enum(BOARD_GAME_TYPES)
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), matchId: number2().nullable(), matched: boolean2() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", matchId: null, matched: false };
      const db = ctx.db();
      const mine = await db.select().from(boardMatches).where(and(eq(boardMatches.hostUserId, user.id), eq(boardMatches.status, "waiting"), eq(boardMatches.visibility, "public"), eq(boardMatches.game, args.game))).limit(1);
      if (mine[0]) {
        const settled = await settleBoardMatch(ctx, mine[0]);
        if (settled.status === "waiting")
          return { ok: true, error: null, matchId: settled.id, matched: false };
      }
      const candidates = await db.select().from(boardMatches).where(and(eq(boardMatches.status, "waiting"), eq(boardMatches.visibility, "public"), eq(boardMatches.game, args.game))).orderBy(asc(boardMatches.id)).limit(10);
      for (const cand of candidates) {
        if (cand.hostUserId === user.id)
          continue;
        const settled = await settleBoardMatch(ctx, cand);
        if (settled.status !== "waiting" || settled.guestUserId !== null)
          continue;
        const now = new Date;
        await db.update(boardMatches).set({ guestUserId: user.id, status: "active", startedAt: now, updatedAt: now }).where(eq(boardMatches.id, settled.id));
        ctx.invalidateQueries();
        return { ok: true, error: null, matchId: settled.id, matched: true };
      }
      await db.update(boardMatches).set({ status: "cancelled" }).where(and(eq(boardMatches.hostUserId, user.id), eq(boardMatches.status, "waiting")));
      const code = await makeBoardCode(ctx);
      const inserted = await db.insert(boardMatches).values({ code, game: args.game, hostUserId: user.id, visibility: "public" }).returning({ id: boardMatches.id });
      const row = inserted[0];
      if (!row)
        return { ok: false, error: "server_error", matchId: null, matched: false };
      ctx.invalidateQueries();
      return { ok: true, error: null, matchId: row.id, matched: false };
    }
  }),
  listOpenMatches: defineAction({
    description: "Lists the platform's open challenges: public board-game matches still waiting for an opponent, newest first (at most 20), each with its game, the host's name, avatar and school stage, and whether the caller is the host. Expired waiting matches are settled (cancelled) instead of listed. Signed-out callers get an empty list.",
    request: object({ token: tokenField }),
    response: object({
      entries: array(object({
        id: number2(),
        game: _enum(BOARD_GAME_TYPES),
        hostName: string2(),
        hostAvatarPreset: string2().nullable(),
        hostStage: string2().nullable(),
        isMine: boolean2(),
        createdAt: string2()
      }))
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { entries: [] };
      const db = ctx.db();
      const rows = await db.select().from(boardMatches).where(and(eq(boardMatches.status, "waiting"), eq(boardMatches.visibility, "public"))).orderBy(desc(boardMatches.id)).limit(40);
      const userRows = await db.select({ id: users.id, name: users.name, avatarPreset: users.avatarPreset, stage: users.stage }).from(users);
      const byId = new Map(userRows.map((u) => [u.id, u]));
      const entries = [];
      for (const row of rows) {
        const settled = await settleBoardMatch(ctx, row);
        if (settled.status !== "waiting" || settled.guestUserId !== null)
          continue;
        const host = byId.get(settled.hostUserId);
        if (!host)
          continue;
        entries.push({
          id: settled.id,
          game: settled.game,
          hostName: host.name,
          hostAvatarPreset: host.avatarPreset,
          hostStage: host.stage,
          isMine: settled.hostUserId === user.id,
          createdAt: settled.createdAt.toISOString()
        });
        if (entries.length >= 20)
          break;
      }
      return { entries };
    }
  }),
  joinOpenMatch: defineAction({
    description: "Joins one public waiting board-game match from the open-challenges lobby by its id and starts it immediately (status 'active'). Errors: 'unauthorized' (no account), 'match_not_found' (no such public match), 'match_own' (the host cannot join their own match), 'match_full' (already joined, started, finished or cancelled).",
    request: object({
      token: string2().min(10).max(120),
      matchId: number2().int().positive()
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), matchId: number2().nullable(), game: _enum(BOARD_GAME_TYPES).nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", matchId: null, game: null };
      const db = ctx.db();
      const rows = await db.select().from(boardMatches).where(eq(boardMatches.id, args.matchId)).limit(1);
      const match = rows[0];
      if (!match || match.visibility !== "public")
        return { ok: false, error: "match_not_found", matchId: null, game: null };
      if (match.hostUserId === user.id)
        return { ok: false, error: "match_own", matchId: null, game: null };
      const settled = await settleBoardMatch(ctx, match);
      if (settled.status !== "waiting" || settled.guestUserId !== null)
        return { ok: false, error: "match_full", matchId: null, game: null };
      const now = new Date;
      await db.update(boardMatches).set({ guestUserId: user.id, status: "active", startedAt: now, updatedAt: now }).where(eq(boardMatches.id, settled.id));
      ctx.invalidateQueries();
      return { ok: true, error: null, matchId: settled.id, game: settled.game };
    }
  }),
  adminOverview: defineAction({
    description: "Admin only: platform-wide totals for the admin panel \u2014 account counts by role, finished exams/practice sessions, answered questions, game results and points, total usage minutes, and the total recorded anti-cheat attempts (students leaving a running exam screen) \u2014 plus the 10 most recent sign-ups and the 10 most recent attempts across all accounts.",
    request: object({ token: string2().min(10).max(120) }),
    response: object({
      totals: object({
        users: number2(),
        students: number2(),
        parents: number2(),
        teachers: number2(),
        admins: number2(),
        banned: number2(),
        attempts: number2(),
        questionsAnswered: number2(),
        gameResults: number2(),
        gamePoints: number2(),
        usageMinutes: number2(),
        cheatAttempts: number2()
      }),
      recentUsers: array(object({
        id: number2(),
        name: string2(),
        identifier: string2(),
        role: _enum(["student", "parent", "teacher", "admin"]),
        createdAt: string2()
      })),
      recentAttempts: array(attemptSummarySchema.extend({ userName: string2().nullable() }))
    }),
    async handler(ctx, args) {
      const empty = {
        totals: { users: 0, students: 0, parents: 0, teachers: 0, admins: 0, banned: 0, attempts: 0, questionsAnswered: 0, gameResults: 0, gamePoints: 0, usageMinutes: 0, cheatAttempts: 0 },
        recentUsers: [],
        recentAttempts: []
      };
      const admin = await requireAdmin(ctx, args.token);
      if (!admin)
        return empty;
      const db = ctx.db();
      const userRows = await db.select().from(users).orderBy(desc(users.id));
      const attemptRows = await db.select().from(attempts).orderBy(desc(attempts.id));
      const gameRows = await db.select({ points: gameResults.points }).from(gameResults);
      const usageRows = await db.select({ minutes: usageMinutes.minutes }).from(usageMinutes);
      const cheatRows = await db.select({ id: cheatEvents.id }).from(cheatEvents);
      const nameOf = new Map(userRows.map((u) => [u.id, u.name]));
      const byRole = (r) => userRows.filter((u) => u.role === r).length;
      return {
        totals: {
          users: userRows.length,
          students: byRole("student"),
          parents: byRole("parent"),
          teachers: byRole("teacher"),
          admins: byRole("admin"),
          banned: userRows.filter((u) => u.bannedAt).length,
          attempts: attemptRows.length,
          questionsAnswered: attemptRows.reduce((s, r) => s + r.total, 0),
          gameResults: gameRows.length,
          gamePoints: gameRows.reduce((s, r) => s + r.points, 0),
          usageMinutes: usageRows.reduce((s, r) => s + r.minutes, 0),
          cheatAttempts: cheatRows.length
        },
        recentUsers: userRows.slice(0, 10).map((u) => ({
          id: u.id,
          name: u.name,
          identifier: u.identifier,
          role: u.role,
          createdAt: u.createdAt.toISOString()
        })),
        recentAttempts: attemptRows.slice(0, 10).map((r) => ({
          ...toSummary(r),
          userName: r.userId !== null ? nameOf.get(r.userId) ?? null : null
        }))
      };
    }
  }),
  adminPublishReadiness: defineAction({
    description: "Admin only: live public-launch (GitHub Pages) readiness. Every flag is verified at call time, never assumed: the Supabase connection is probed live (Auth + data tables), the launch files are checked on disk (the Pages deploy workflow + build script + static-edition client code, the RLS script embedded in the shipped launch kit, PUBLISHING.md presence), the source tree is scanned for any service_role key (only the public anon key may ship), the local Git repository state is read from git itself (branch, origin remote, whether a commit exists), and the platform's real accounts and finished attempts are counted. The steps that live outside the code (enabling Pages in the GitHub repo settings, running the RLS script, updating the Supabase Site URL, an outside sign-in test from Egypt) are NOT reported here as done; the panel lists them separately as owner steps.",
    request: object({ token: string2().min(10).max(120) }),
    privileged: [PrivilegedContracts.supabaseStatus, PrivilegedContracts.launchPrepStatus],
    response: object({
      isAdmin: boolean2(),
      supabaseUrl: string2(),
      supabaseAuthOk: boolean2(),
      supabaseTablesOk: boolean2(),
      supabaseError: string2().nullable(),
      accounts: number2(),
      attempts: number2(),
      pagesConfigReady: boolean2(),
      rlsScriptReady: boolean2(),
      publishingGuideReady: boolean2(),
      anonKeyOnly: boolean2(),
      gitRepoReady: boolean2(),
      gitBranch: string2().nullable(),
      gitRemote: string2().nullable(),
      gitHasCommit: boolean2()
    }),
    async handler(ctx, args) {
      const empty = {
        isAdmin: false,
        supabaseUrl: SUPABASE_URL,
        supabaseAuthOk: false,
        supabaseTablesOk: false,
        supabaseError: null,
        accounts: 0,
        attempts: 0,
        pagesConfigReady: false,
        rlsScriptReady: false,
        publishingGuideReady: false,
        anonKeyOnly: false,
        gitRepoReady: false,
        gitBranch: null,
        gitRemote: null,
        gitHasCommit: false
      };
      const admin = await requireAdmin(ctx, args.token);
      if (!admin)
        return empty;
      const db = ctx.db();
      const userRows = await db.select({ id: users.id }).from(users);
      const attemptRows = await db.select({ id: attempts.id }).from(attempts);
      let authOk = false;
      let tablesOk = false;
      let error = "supabase_unreachable";
      try {
        const status = await ctx.executePrivileged(PrivilegedContracts.supabaseStatus, {});
        authOk = status.authOk;
        tablesOk = status.tablesOk;
        error = status.error;
      } catch {}
      let prep = {
        pagesConfigReady: false,
        rlsScriptReady: false,
        publishingGuideReady: false,
        anonKeyOnly: false,
        gitRepoReady: false,
        gitBranch: null,
        gitRemote: null,
        gitHasCommit: false
      };
      try {
        prep = await ctx.executePrivileged(PrivilegedContracts.launchPrepStatus, {});
      } catch {}
      return {
        ...empty,
        isAdmin: true,
        supabaseAuthOk: authOk,
        supabaseTablesOk: tablesOk,
        supabaseError: error,
        accounts: userRows.length,
        attempts: attemptRows.length,
        ...prep
      };
    }
  }),
  adminListUsers: defineAction({
    description: "Admin only: lists every account (newest first, up to 500) with its role and per-account activity totals \u2014 finished exams, answered questions, game points and games played, total usage minutes, recorded anti-cheat attempts, and the account's current player level and rank tier \u2014 for the admin panel's account management list.",
    request: object({ token: string2().min(10).max(120) }),
    response: object({
      users: array(publicUserSchema.extend({
        exams: number2(),
        questionsAnswered: number2(),
        gamePoints: number2(),
        gamesPlayed: number2(),
        usageMinutes: number2(),
        cheatAttempts: number2(),
        level: number2(),
        rankTier: _enum(["bronze", "silver", "gold", "diamond", "super", "legendary", "global"]),
        levelOverride: number2().nullable(),
        rankOverride: _enum(["bronze", "silver", "gold", "diamond", "super", "legendary", "global"]).nullable()
      }))
    }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin)
        return { users: [] };
      const db = ctx.db();
      const userRows = await db.select().from(users).orderBy(desc(users.id)).limit(500);
      const attemptRows = await db.select({ userId: attempts.userId, total: attempts.total, correct: attempts.correct }).from(attempts);
      const gameRows = await db.select({ userId: gameResults.userId, points: gameResults.points }).from(gameResults);
      const usageRows = await db.select({ userId: usageMinutes.userId, minutes: usageMinutes.minutes }).from(usageMinutes);
      const cheatRows = await db.select({ userId: cheatEvents.userId }).from(cheatEvents);
      const agg = new Map;
      const blank = () => ({ exams: 0, questionsAnswered: 0, correctAnswers: 0, gamePoints: 0, gamesPlayed: 0, usageMinutes: 0, cheatAttempts: 0 });
      const bump = (userId) => {
        if (userId === null)
          return null;
        const cur = agg.get(userId) ?? blank();
        agg.set(userId, cur);
        return cur;
      };
      for (const r of attemptRows) {
        const c = bump(r.userId);
        if (c) {
          c.exams += 1;
          c.questionsAnswered += r.total;
          c.correctAnswers += r.correct;
        }
      }
      for (const r of gameRows) {
        const c = bump(r.userId);
        if (c) {
          c.gamePoints += r.points;
          c.gamesPlayed += 1;
        }
      }
      for (const r of usageRows) {
        const c = bump(r.userId);
        if (c)
          c.usageMinutes += r.minutes;
      }
      for (const r of cheatRows) {
        const c = bump(r.userId);
        if (c)
          c.cheatAttempts += 1;
      }
      return {
        users: userRows.map((u) => {
          const a = agg.get(u.id) ?? blank();
          return {
            ...toPublicUser(u),
            exams: a.exams,
            questionsAnswered: a.questionsAnswered,
            gamePoints: a.gamePoints,
            gamesPlayed: a.gamesPlayed,
            usageMinutes: a.usageMinutes,
            cheatAttempts: a.cheatAttempts,
            level: effectiveLevel(u.levelOverride, a.gamePoints),
            rankTier: effectiveRankTier(u.rankOverride, a.gamePoints + a.correctAnswers * LEAGUE_EXAM_POINT_PER_CORRECT),
            levelOverride: u.levelOverride,
            rankOverride: u.rankOverride
          };
        })
      };
    }
  }),
  adminSetUserRole: defineAction({
    description: "Admin only: changes another account's role (student / parent / teacher / admin) \u2014 this is how the owner grants or revokes admin permissions. Safety rules: an admin cannot change their own role (error 'cannot_change_own_role'), and the platform owner's account is locked to admin (error 'owner_locked'). The new role is mirrored to the account's Supabase profile when linked (best effort).",
    privileged: [PrivilegedContracts.supabaseSyncProfile],
    request: object({
      token: string2().min(10).max(120),
      userId: number2().int().positive(),
      role: _enum(["student", "parent", "teacher", "admin"])
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), user: publicUserSchema.nullable() }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin)
        return { ok: false, error: "unauthorized", user: null };
      if (args.userId === admin.id)
        return { ok: false, error: "cannot_change_own_role", user: null };
      const db = ctx.db();
      const rows = await db.select().from(users).where(eq(users.id, args.userId)).limit(1);
      const target = rows[0];
      if (!target)
        return { ok: false, error: "user_not_found", user: null };
      if (target.identifier === OWNER_ADMIN_IDENTIFIER && args.role !== "admin") {
        return { ok: false, error: "owner_locked", user: null };
      }
      await db.update(users).set({ role: args.role }).where(eq(users.id, target.id));
      const updated = { ...target, role: args.role };
      await syncSupabaseProfile(ctx, updated);
      ctx.invalidateQueries();
      return { ok: true, error: null, user: toPublicUser(updated) };
    }
  }),
  adminBanUser: defineAction({
    description: "Admin only: bans an account (\u062D\u0638\u0631) \u2014 stamps banned_at (and an optional admin note as the reason), and deletes every live session of that account so it is signed out everywhere at once. A banned account cannot sign in by password or by code and cannot re-register with the same identifier; its row and all its progress are kept so the ban can be lifted later. Safety rules mirror role changes: an admin cannot ban their own account (error 'cannot_ban_self'), and the platform owner's account can never be banned (error 'owner_locked'). The Supabase profile-sync contract has no banned/status field, so the ban is enforced by the platform server \u2014 the only sign-in gate \u2014 and is not mirrored.",
    request: object({
      token: string2().min(10).max(120),
      userId: number2().int().positive(),
      reason: string2().trim().max(200).optional()
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), user: publicUserSchema.nullable() }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin)
        return { ok: false, error: "unauthorized", user: null };
      if (args.userId === admin.id)
        return { ok: false, error: "cannot_ban_self", user: null };
      const db = ctx.db();
      const rows = await db.select().from(users).where(eq(users.id, args.userId)).limit(1);
      const target = rows[0];
      if (!target)
        return { ok: false, error: "user_not_found", user: null };
      if (target.identifier === OWNER_ADMIN_IDENTIFIER) {
        return { ok: false, error: "owner_locked", user: null };
      }
      const bannedAt = new Date;
      const reason = args.reason?.trim() ? args.reason.trim() : null;
      await db.update(users).set({ bannedAt, banReason: reason }).where(eq(users.id, target.id));
      await db.delete(sessions).where(eq(sessions.userId, target.id));
      await db.delete(loginCodes).where(eq(loginCodes.userId, target.id));
      ctx.invalidateQueries();
      return { ok: true, error: null, user: toPublicUser({ ...target, bannedAt, banReason: reason }) };
    }
  }),
  adminUnbanUser: defineAction({
    description: "Admin only: lifts an account's ban (\u0625\u0644\u063A\u0627\u0621 \u0627\u0644\u062D\u0638\u0631) \u2014 clears banned_at and the stored reason. The account keeps its password, role and all its progress, and can sign in again right away; it disappears from the banned-accounts list.",
    request: object({
      token: string2().min(10).max(120),
      userId: number2().int().positive()
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), user: publicUserSchema.nullable() }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin)
        return { ok: false, error: "unauthorized", user: null };
      const db = ctx.db();
      const rows = await db.select().from(users).where(eq(users.id, args.userId)).limit(1);
      const target = rows[0];
      if (!target)
        return { ok: false, error: "user_not_found", user: null };
      await db.update(users).set({ bannedAt: null, banReason: null }).where(eq(users.id, target.id));
      ctx.invalidateQueries();
      return { ok: true, error: null, user: toPublicUser({ ...target, bannedAt: null, banReason: null }) };
    }
  }),
  adminDeleteUser: defineAction({
    description: "Admin only: PERMANENTLY deletes an account and everything it owns \u2014 profile, sessions and sign-in codes, exam/practice attempts, game results and points, usage minutes, store purchases, certificates, friendships and friend requests, guardian links, duels / word races / board matches / contests / tournament / study-room / exam-challenge rows it took part in, its teams (and their battles), its community posts, notes, translations, dialogues, assistant answers, favourites, notifications and anti-cheat events \u2014 then the account row itself and its avatar photo. There is no undo. Safety rules: an admin cannot delete their own account (error 'cannot_delete_self'), the platform owner's account can never be deleted (error 'owner_locked'), and the caller must re-type the account's exact name as `confirmName` (error 'confirm_mismatch') so a stray tap can never erase an account. The account's mirrored Supabase rows (profile / attempts / game results / usage) are removed best-effort through the delete contract; the Supabase Auth login itself can only be removed by the project owner in the Supabase dashboard, because deleting Auth users needs the service_role key, which never ships in this codebase.",
    privileged: [PrivilegedContracts.supabaseDeleteAccountData],
    request: object({
      token: string2().min(10).max(120),
      userId: number2().int().positive(),
      confirmName: string2().trim().min(1).max(120)
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), deletedName: string2().nullable() }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin)
        return { ok: false, error: "unauthorized", deletedName: null };
      if (args.userId === admin.id)
        return { ok: false, error: "cannot_delete_self", deletedName: null };
      const db = ctx.db();
      const rows = await db.select().from(users).where(eq(users.id, args.userId)).limit(1);
      const target = rows[0];
      if (!target)
        return { ok: false, error: "user_not_found", deletedName: null };
      if (target.identifier === OWNER_ADMIN_IDENTIFIER) {
        return { ok: false, error: "owner_locked", deletedName: null };
      }
      if (args.confirmName.trim() !== target.name) {
        return { ok: false, error: "confirm_mismatch", deletedName: null };
      }
      const uid = target.id;
      const duelRows = await db.select({ id: duels.id }).from(duels).where(or(eq(duels.hostUserId, uid), eq(duels.guestUserId, uid)));
      const raceRows = await db.select({ id: wordRaces.id }).from(wordRaces).where(or(eq(wordRaces.hostUserId, uid), eq(wordRaces.guestUserId, uid)));
      const contestRows = await db.select({ id: contests.id }).from(contests).where(eq(contests.hostUserId, uid));
      const matchRows = await db.select({ id: tournamentMatches.id }).from(tournamentMatches).where(or(eq(tournamentMatches.aUserId, uid), eq(tournamentMatches.bUserId, uid)));
      const roomRows = await db.select({ id: studyRooms.id }).from(studyRooms).where(eq(studyRooms.hostUserId, uid));
      const examChallengeRows = await db.select({ id: examChallenges.id }).from(examChallenges).where(or(eq(examChallenges.challengerUserId, uid), eq(examChallenges.opponentUserId, uid)));
      const questionRows = await db.select({ id: communityQuestions.id }).from(communityQuestions).where(eq(communityQuestions.userId, uid));
      const teamRows = await db.select({ id: teams.id }).from(teams).where(eq(teams.ownerUserId, uid));
      const teamIds = teamRows.map((r) => r.id);
      const battleRows = await db.select({ id: teamBattles.id }).from(teamBattles).where(teamIds.length > 0 ? or(eq(teamBattles.createdByUserId, uid), inArray(teamBattles.teamAId, teamIds), inArray(teamBattles.teamBId, teamIds)) : eq(teamBattles.createdByUserId, uid));
      const announcementRows = await db.select({ id: announcements.id }).from(announcements).where(eq(announcements.createdByUserId, uid));
      const duelIds = duelRows.map((r) => r.id);
      if (duelIds.length > 0)
        await db.delete(duelAnswers).where(inArray(duelAnswers.duelId, duelIds));
      const raceIds = raceRows.map((r) => r.id);
      if (raceIds.length > 0)
        await db.delete(wordRaceAnswers).where(inArray(wordRaceAnswers.raceId, raceIds));
      const contestIds = contestRows.map((r) => r.id);
      if (contestIds.length > 0) {
        await db.delete(contestAnswers).where(inArray(contestAnswers.contestId, contestIds));
        await db.delete(contestPlayers).where(inArray(contestPlayers.contestId, contestIds));
      }
      const matchIds = matchRows.map((r) => r.id);
      if (matchIds.length > 0)
        await db.delete(tournamentAnswers).where(inArray(tournamentAnswers.matchId, matchIds));
      const roomIds = roomRows.map((r) => r.id);
      if (roomIds.length > 0) {
        await db.delete(studyRoomAnswers).where(inArray(studyRoomAnswers.roomId, roomIds));
        await db.delete(studyRoomMembers).where(inArray(studyRoomMembers.roomId, roomIds));
      }
      const examChallengeIds = examChallengeRows.map((r) => r.id);
      if (examChallengeIds.length > 0) {
        await db.delete(examChallengeAnswers).where(inArray(examChallengeAnswers.challengeId, examChallengeIds));
      }
      const questionIds = questionRows.map((r) => r.id);
      if (questionIds.length > 0)
        await db.delete(communityAnswers).where(inArray(communityAnswers.questionId, questionIds));
      const battleIds = battleRows.map((r) => r.id);
      if (battleIds.length > 0)
        await db.delete(teamBattlePlays).where(inArray(teamBattlePlays.battleId, battleIds));
      const announcementIds = announcementRows.map((r) => r.id);
      if (announcementIds.length > 0) {
        await db.delete(announcementEntries).where(inArray(announcementEntries.announcementId, announcementIds));
      }
      await db.delete(sessions).where(eq(sessions.userId, uid));
      await db.delete(loginCodes).where(eq(loginCodes.userId, uid));
      await db.delete(passwordResets).where(eq(passwordResets.userId, uid));
      await db.delete(accountLinks).where(or(eq(accountLinks.guardianId, uid), eq(accountLinks.studentId, uid)));
      await db.delete(attempts).where(eq(attempts.userId, uid));
      await db.delete(gameResults).where(eq(gameResults.userId, uid));
      await db.delete(usageMinutes).where(eq(usageMinutes.userId, uid));
      await db.delete(duelAnswers).where(eq(duelAnswers.userId, uid));
      await db.delete(duels).where(or(eq(duels.hostUserId, uid), eq(duels.guestUserId, uid)));
      await db.delete(wordRaceAnswers).where(eq(wordRaceAnswers.userId, uid));
      await db.delete(wordRaces).where(or(eq(wordRaces.hostUserId, uid), eq(wordRaces.guestUserId, uid)));
      await db.delete(certificates).where(eq(certificates.userId, uid));
      await db.delete(boardMatches).where(or(eq(boardMatches.hostUserId, uid), eq(boardMatches.guestUserId, uid)));
      await db.delete(flashcardMarks).where(eq(flashcardMarks.userId, uid));
      await db.delete(storePurchases).where(eq(storePurchases.userId, uid));
      await db.delete(placementResults).where(eq(placementResults.userId, uid));
      await db.delete(communityAnswers).where(eq(communityAnswers.userId, uid));
      await db.delete(communityQuestions).where(eq(communityQuestions.userId, uid));
      await db.delete(friendships).where(or(eq(friendships.userId, uid), eq(friendships.friendId, uid)));
      await db.delete(friendRequests).where(or(eq(friendRequests.fromUserId, uid), eq(friendRequests.toUserId, uid)));
      await db.delete(gameChallenges).where(or(eq(gameChallenges.fromUserId, uid), eq(gameChallenges.toUserId, uid)));
      await db.delete(dailyRewards).where(eq(dailyRewards.userId, uid));
      await db.delete(teamBattlePlays).where(eq(teamBattlePlays.userId, uid));
      if (battleIds.length > 0)
        await db.delete(teamBattles).where(inArray(teamBattles.id, battleIds));
      await db.delete(teamMembers).where(eq(teamMembers.userId, uid));
      if (teamIds.length > 0)
        await db.delete(teams).where(inArray(teams.id, teamIds));
      await db.delete(tournamentEntries).where(eq(tournamentEntries.userId, uid));
      await db.delete(tournamentAnswers).where(eq(tournamentAnswers.userId, uid));
      if (matchIds.length > 0)
        await db.delete(tournamentMatches).where(inArray(tournamentMatches.id, matchIds));
      await db.delete(notifications).where(eq(notifications.userId, uid));
      await db.delete(contestAnswers).where(eq(contestAnswers.userId, uid));
      await db.delete(contestPlayers).where(eq(contestPlayers.userId, uid));
      if (contestIds.length > 0)
        await db.delete(contests).where(inArray(contests.id, contestIds));
      await db.delete(assistantAnswers).where(eq(assistantAnswers.userId, uid));
      await db.delete(announcementEntries).where(eq(announcementEntries.userId, uid));
      if (announcementIds.length > 0)
        await db.delete(announcements).where(inArray(announcements.id, announcementIds));
      await db.delete(studyRoomAnswers).where(eq(studyRoomAnswers.userId, uid));
      await db.delete(studyRoomMembers).where(eq(studyRoomMembers.userId, uid));
      if (roomIds.length > 0)
        await db.delete(studyRooms).where(inArray(studyRooms.id, roomIds));
      await db.delete(examChallengeAnswers).where(eq(examChallengeAnswers.userId, uid));
      if (examChallengeIds.length > 0)
        await db.delete(examChallenges).where(inArray(examChallenges.id, examChallengeIds));
      await db.delete(termFavorites).where(eq(termFavorites.userId, uid));
      await db.delete(photoTranslations).where(eq(photoTranslations.userId, uid));
      await db.delete(smartNotes).where(eq(smartNotes.userId, uid));
      await db.delete(lessonDialogues).where(eq(lessonDialogues.userId, uid));
      await db.delete(cheatEvents).where(eq(cheatEvents.userId, uid));
      await db.delete(users).where(eq(users.id, uid));
      if (target.avatarBlobKey) {
        try {
          await ctx.blobs.delete(target.avatarBlobKey);
        } catch {}
      }
      if (target.supabaseId) {
        try {
          await ctx.executePrivileged(PrivilegedContracts.supabaseDeleteAccountData, {
            supabaseUserId: target.supabaseId
          });
        } catch {}
      }
      ctx.invalidateQueries();
      return { ok: true, error: null, deletedName: target.name };
    }
  }),
  adminListBannedUsers: defineAction({
    description: "Admin only: lists every currently banned account (most recently banned first), each with its ban timestamp and the admin's stored reason, for the admin panel's banned-accounts section \u2014 the place an admin lifts a ban from.",
    request: object({ token: string2().min(10).max(120) }),
    response: object({ users: array(publicUserSchema) }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin)
        return { users: [] };
      const db = ctx.db();
      const rows = await db.select().from(users).where(isNotNull(users.bannedAt)).orderBy(desc(users.bannedAt)).limit(500);
      return { users: rows.map(toPublicUser) };
    }
  }),
  adminUserProgress: defineAction({
    description: `Admin only: returns any account's full dossier for the admin panel's account-details view (opened from the "!" button next to the account's name): the profile, progress statistics and recent exam/practice attempts, plus the account's usage time (total minutes and a per-day breakdown, newest day first), per-subject grade breakdown (exams, average and best score per subject), game totals, live-duel record, earned-certificate count, and the anti-cheat record \u2014 the account's total recorded cheat attempts plus its 20 most recent ones (subject, grade, exam screen, kind, time) (no parent/teacher link required).`,
    request: object({
      token: string2().min(10).max(120),
      userId: number2().int().positive(),
      limit: number2().int().positive().max(100).default(30)
    }),
    response: object({
      user: publicUserSchema.nullable(),
      attempts: array(attemptSummarySchema),
      stats: statsSchema,
      details: object({
        usageMinutes: number2(),
        activeDays: number2(),
        usageDays: array(object({ date: string2(), minutes: number2() })),
        subjectGrades: array(object({
          subject: string2(),
          grade: string2(),
          exams: number2(),
          questions: number2(),
          correct: number2(),
          avgPct: number2(),
          bestPct: number2()
        })),
        examCount: number2(),
        practiceCount: number2(),
        gamesPlayed: number2(),
        gamePoints: number2(),
        level: number2(),
        levelOverride: number2().nullable(),
        rankOverride: _enum(["bronze", "silver", "gold", "diamond", "super", "legendary", "global"]).nullable(),
        rank: rankInfoSchema,
        duelsPlayed: number2(),
        duelsWon: number2(),
        certificates: number2(),
        cheatAttempts: number2(),
        cheatEvents: array(object({
          subject: string2(),
          grade: string2(),
          examKind: _enum(["standard", "interactive"]),
          kind: _enum(["tab_switch", "window_blur"]),
          createdAt: string2()
        }))
      })
    }),
    async handler(ctx, args) {
      const emptyDetails = {
        usageMinutes: 0,
        activeDays: 0,
        usageDays: [],
        subjectGrades: [],
        examCount: 0,
        practiceCount: 0,
        gamesPlayed: 0,
        gamePoints: 0,
        level: 1,
        levelOverride: null,
        rankOverride: null,
        rank: { tier: "bronze", points: 0, gamePoints: 0, examPoints: 0, nextAt: 300, granted: false, levelOverride: null, rankOverride: null },
        duelsPlayed: 0,
        duelsWon: 0,
        certificates: 0,
        cheatAttempts: 0,
        cheatEvents: []
      };
      const empty = { user: null, attempts: [], stats: statsOf([]), details: emptyDetails };
      const admin = await requireAdmin(ctx, args.token);
      if (!admin)
        return empty;
      const db = ctx.db();
      const rows = await db.select().from(users).where(eq(users.id, args.userId)).limit(1);
      const target = rows[0];
      if (!target)
        return empty;
      const all = await db.select().from(attempts).where(eq(attempts.userId, target.id)).orderBy(desc(attempts.id));
      const usageRows = await db.select().from(usageMinutes).where(eq(usageMinutes.userId, target.id)).orderBy(desc(usageMinutes.localDate));
      const gameRows = await db.select({ points: gameResults.points }).from(gameResults).where(eq(gameResults.userId, target.id));
      const duelRows = await db.select({ winnerUserId: duels.winnerUserId }).from(duels).where(and(eq(duels.status, "finished"), or(eq(duels.hostUserId, target.id), eq(duels.guestUserId, target.id))));
      const certRows = await db.select({ id: certificates.id }).from(certificates).where(eq(certificates.userId, target.id));
      const cheatEventRows = await db.select().from(cheatEvents).where(eq(cheatEvents.userId, target.id)).orderBy(desc(cheatEvents.id));
      const bySubject = new Map;
      for (const a of all) {
        const key = `${a.subject}|${a.grade}`;
        const cur = bySubject.get(key) ?? { subject: a.subject, grade: a.grade, exams: 0, questions: 0, correct: 0, pctSum: 0, bestPct: 0 };
        cur.exams += 1;
        cur.questions += a.total;
        cur.correct += a.correct;
        cur.pctSum += a.scorePct;
        cur.bestPct = Math.max(cur.bestPct, a.scorePct);
        bySubject.set(key, cur);
      }
      const subjectGrades = [...bySubject.values()].map((s) => ({
        subject: s.subject,
        grade: s.grade,
        exams: s.exams,
        questions: s.questions,
        correct: s.correct,
        avgPct: s.exams ? Math.round(s.pctSum / s.exams * 10) / 10 : 0,
        bestPct: s.bestPct
      })).sort((a, b) => b.exams - a.exams);
      const gamePointsTotal = gameRows.reduce((s, r) => s + r.points, 0);
      return {
        user: toPublicUser(target),
        attempts: all.slice(0, args.limit).map(toSummary),
        stats: statsOf(all),
        details: {
          usageMinutes: usageRows.reduce((s, r) => s + r.minutes, 0),
          activeDays: usageRows.length,
          usageDays: usageRows.slice(0, 60).map((r) => ({ date: r.localDate, minutes: r.minutes })),
          subjectGrades,
          examCount: all.filter((a) => a.mode === "exam").length,
          practiceCount: all.filter((a) => a.mode === "practice").length,
          gamesPlayed: gameRows.length,
          gamePoints: gamePointsTotal,
          level: effectiveLevel(target.levelOverride, gamePointsTotal),
          levelOverride: target.levelOverride,
          rankOverride: target.rankOverride,
          rank: await rankInfoFor(ctx, target.id),
          duelsPlayed: duelRows.length,
          duelsWon: duelRows.filter((d) => d.winnerUserId === target.id).length,
          certificates: certRows.length,
          cheatAttempts: cheatEventRows.length,
          cheatEvents: cheatEventRows.slice(0, 20).map((r) => ({
            subject: r.subject,
            grade: r.grade,
            examKind: r.examKind,
            kind: r.kind,
            createdAt: r.createdAt.toISOString()
          }))
        }
      };
    }
  }),
  adminAdjustPoints: defineAction({
    description: "Admin only: grants, deducts or sets an account's points total. Points are the platform's single currency: the player level and the rank points both derive from the points pool, so the adjustment is written as one 'admin' row in that pool (mode 'add' applies the signed amount; mode 'set' writes the difference to the requested total; the pool is never driven below zero) and the account's points \u2014 and with them the points-derived level and rank \u2014 move at once, in the student's profile, the leaderboards and the weekly league, with the row itself visible in the student's recent results as an admin adjustment. A manual level/rank override set via adminSetLevelRank takes precedence over the points-derived values and is NOT changed by this action. Returns the applied delta and the account's fresh points, effective level and rank. Mirrored to the account's Supabase game results when linked (best effort).",
    privileged: [PrivilegedContracts.supabaseSyncGameResult],
    request: object({
      token: string2().min(10).max(120),
      userId: number2().int().positive(),
      mode: _enum(["add", "set"]),
      amount: number2().int().min(-1e5).max(1e6),
      localDate: string2().regex(/^\d{4}-\d{2}-\d{2}$/)
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      appliedDelta: number2(),
      gamePoints: number2(),
      level: number2(),
      rank: rankInfoSchema.nullable()
    }),
    async handler(ctx, args) {
      const denied = { ok: false, appliedDelta: 0, gamePoints: 0, level: 1, rank: null };
      const admin = await requireAdmin(ctx, args.token);
      if (!admin)
        return { ...denied, error: "unauthorized" };
      const target = await userRowById(ctx, args.userId);
      if (!target)
        return { ...denied, error: "user_not_found" };
      if (args.mode === "add" && args.amount === 0)
        return { ...denied, error: "invalid_amount" };
      if (args.mode === "set" && args.amount < 0)
        return { ...denied, error: "invalid_amount" };
      const current = await totalGamePoints(ctx, target.id);
      let delta = args.mode === "add" ? args.amount : args.amount - current;
      if (current + delta < 0)
        delta = -current;
      if (delta !== 0) {
        const db = ctx.db();
        await db.insert(gameResults).values({
          userId: target.id,
          gameType: "admin",
          bankId: "admin",
          stage: target.stage ?? "",
          grade: target.grade ?? "",
          subject: "admin",
          points: delta,
          correct: 0,
          total: 0,
          durationSec: 0,
          localDate: args.localDate,
          dailyBonus: 0,
          ref: `admin:${admin.id}:${Date.now()}`
        });
        if (target.supabaseId) {
          try {
            await ctx.executePrivileged(PrivilegedContracts.supabaseSyncGameResult, {
              supabaseUserId: target.supabaseId,
              game: "admin",
              points: delta
            });
          } catch {}
        }
        ctx.invalidateQueries();
      }
      const gamePoints = current + delta;
      return {
        ok: true,
        error: null,
        appliedDelta: delta,
        gamePoints,
        level: effectiveLevel(target.levelOverride, gamePoints),
        rank: await rankInfoFor(ctx, target.id)
      };
    }
  }),
  adminSetLevelRank: defineAction({
    description: "Admin only: sets or clears an account's manual level and/or rank-tier overrides \u2014 the admin's direct control over level and rank, completely independent of points. While an override is set it replaces the points-derived value everywhere (games hub level, profile rank badge, leaderboards, weekly league, community, level certificates); the account's points are never read or changed by this action, and clearing an override (passing null for it) returns that value to the points-derived calculation at once. Each side is independent: setLevel/setRank say which override this call touches, and a null level/rankTier with its flag set clears that override. Returns the account's points (unchanged), its new effective level and its full rank info.",
    request: object({
      token: string2().min(10).max(120),
      userId: number2().int().positive(),
      setLevel: boolean2(),
      level: number2().int().min(1).max(100).nullable(),
      setRank: boolean2(),
      rankTier: _enum(["bronze", "silver", "gold", "diamond", "super", "legendary", "global"]).nullable()
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      gamePoints: number2(),
      level: number2(),
      levelOverride: number2().nullable(),
      rank: rankInfoSchema.nullable()
    }),
    async handler(ctx, args) {
      const denied = { ok: false, gamePoints: 0, level: 1, levelOverride: null, rank: null };
      const admin = await requireAdmin(ctx, args.token);
      if (!admin)
        return { ...denied, error: "unauthorized" };
      const target = await userRowById(ctx, args.userId);
      if (!target)
        return { ...denied, error: "user_not_found" };
      if (!args.setLevel && !args.setRank)
        return { ...denied, error: "nothing_to_set" };
      const db = ctx.db();
      const patch = {};
      if (args.setLevel)
        patch.levelOverride = args.level;
      if (args.setRank)
        patch.rankOverride = args.rankTier;
      await db.update(users).set(patch).where(eq(users.id, target.id));
      ctx.invalidateQueries();
      const gamePoints = await totalGamePoints(ctx, target.id);
      const levelOverride = args.setLevel ? args.level : target.levelOverride;
      return {
        ok: true,
        error: null,
        gamePoints,
        level: effectiveLevel(levelOverride, gamePoints),
        levelOverride,
        rank: await rankInfoFor(ctx, target.id)
      };
    }
  }),
  askAssistant: defineAction({
    description: "Asks the platform's AI study assistant a question and returns a simple explanation with examples. The assistant is a server-side model call grounded in the optional subject/topic context and \u2014 when the student asks from an exam review \u2014 the platform bank's own explanation of that exact question, which it must stay faithful to. Signed-in accounts only.",
    request: object({
      token: tokenField,
      lang: _enum(["ar", "en"]),
      question: string2().trim().min(2).max(800),
      subject: string2().max(60).optional(),
      topic: string2().max(120).optional(),
      referenceWhy: string2().max(2000).optional(),
      referenceAnswer: string2().max(300).optional(),
      history: array(object({
        role: _enum(["user", "assistant"]),
        text: string2().max(1000)
      })).max(8).optional()
    }),
    response: object({ answer: string2(), answerId: number2() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const ar = args.lang === "ar";
      const { system, factRows, storyFactAr, storyFactEn } = await assistantGrounding(ctx, ar);
      const parts = [];
      if (args.subject)
        parts.push(ar ? `\u0627\u0644\u0645\u0627\u062F\u0629: ${args.subject}` : `Subject: ${args.subject}`);
      if (args.topic)
        parts.push(ar ? `\u0627\u0644\u0645\u0648\u0636\u0648\u0639: ${args.topic}` : `Topic: ${args.topic}`);
      if (args.referenceAnswer) {
        parts.push(ar ? `\u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0635\u062D\u064A\u062D\u0629 \u0641\u064A \u0628\u0646\u0643 \u0627\u0644\u0645\u0646\u0635\u0629: ${args.referenceAnswer}` : `The platform bank's correct answer: ${args.referenceAnswer}`);
      }
      if (args.referenceWhy) {
        parts.push(ar ? `\u0627\u0644\u0634\u0631\u062D \u0627\u0644\u0645\u0631\u062C\u0639\u064A \u0645\u0646 \u0628\u0646\u0643 \u0623\u0633\u0626\u0644\u0629 \u0627\u0644\u0645\u0646\u0635\u0629 (\u0627\u0644\u062A\u0632\u0645 \u0628\u0647): ${args.referenceWhy}` : `Reference explanation from the platform's question bank (stay faithful to it): ${args.referenceWhy}`);
      }
      parts.push(...matchedFactParts(factRows, `${args.question} ${args.subject ?? ""} ${args.topic ?? ""}`, ar));
      const pin = storyPinPart(args.question, args.subject, storyFactAr, storyFactEn, ar);
      if (pin && !parts.some((p) => p.includes(pin)))
        parts.push(pin);
      const liveBlock = await liveContextBlock(args.question, ar).catch(() => "");
      if (liveBlock)
        parts.push(liveBlock);
      if (args.history && args.history.length > 0) {
        const lines = args.history.map((h) => h.role === "user" ? ar ? `\u0627\u0644\u0637\u0627\u0644\u0628: ${h.text}` : `Student: ${h.text}` : ar ? `\u0627\u0644\u0645\u0633\u0627\u0639\u062F: ${h.text}` : `Assistant: ${h.text}`);
        parts.push((ar ? `\u0627\u0644\u0645\u062D\u0627\u062F\u062B\u0629 \u0627\u0644\u0644\u064A \u0641\u0627\u062A\u062A:
` : `Conversation so far:
`) + lines.join(`
`));
      }
      parts.push(ar ? `\u0633\u0624\u0627\u0644 \u0627\u0644\u0637\u0627\u0644\u0628: ${args.question}` : `Student question: ${args.question}`);
      const answer = (await ctx.inference.complete(parts.join(`
`), {
        system,
        schema: string2(),
        timeout_secs: 90
      })).trim();
      const answerId = await storeAssistantAnswer(ctx, user.id, answer);
      return { answer, answerId };
    }
  }),
  askAssistantPhoto: defineAction({
    description: "Photograph-a-question: the student sends a photo of a question from their book (JPEG/PNG, client-downscaled); the assistant reads the question from the photo, returns the recognized question text, and explains it step by step with an example \u2014 grounded in the same current-curriculum facts as askAssistant. The answer is stored like a typed answer, so it can be voiced by getAssistantAudio. Signed-in accounts only.",
    request: object({
      token: tokenField,
      lang: _enum(["ar", "en"]),
      subject: string2().max(60).optional(),
      note: string2().trim().max(300).optional(),
      imageMime: _enum(["image/jpeg", "image/png"]),
      imageData: string2().min(100).max(4500000)
    }),
    response: object({ questionText: string2(), answer: string2(), answerId: number2() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const bin = atob(args.imageData);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0;i < bin.length; i++)
        bytes[i] = bin.charCodeAt(i);
      if (!imageSignatureMatches(bytes, args.imageMime))
        throw new Error("invalid_image");
      const ar = args.lang === "ar";
      const { system, factRows } = await assistantGrounding(ctx, ar);
      const parts = [];
      if (args.subject)
        parts.push(ar ? `\u0627\u0644\u0645\u0627\u062F\u0629: ${args.subject}` : `Subject: ${args.subject}`);
      if (args.note) {
        parts.push(ar ? `\u0645\u0644\u062D\u0648\u0638\u0629 \u0627\u0644\u0637\u0627\u0644\u0628 \u0645\u0639 \u0627\u0644\u0635\u0648\u0631\u0629: ${args.note}` : `The student's note with the photo: ${args.note}`);
        parts.push(...matchedFactParts(factRows, `${args.note} ${args.subject ?? ""}`, ar));
      }
      parts.push(ar ? "\u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0631\u0641\u0642\u0629 \u0641\u064A\u0647\u0627 \u0633\u0624\u0627\u0644 \u0645\u0646 \u0643\u062A\u0627\u0628 \u0627\u0644\u0637\u0627\u0644\u0628. \u0627\u0642\u0631\u0623 \u0627\u0644\u0633\u0624\u0627\u0644 \u0645\u0646 \u0627\u0644\u0635\u0648\u0631\u0629 \u0628\u062F\u0642\u0629 \u0643\u0645\u0627 \u0647\u0648 \u0645\u0643\u062A\u0648\u0628 (\u0628\u0645\u0627 \u0641\u064A\u0647 \u0627\u0644\u0627\u062E\u062A\u064A\u0627\u0631\u0627\u062A \u0644\u0648 \u0645\u0648\u062C\u0648\u062F\u0629)\u060C \u062B\u0645 \u0627\u0634\u0631\u062D\u0647 \u062E\u0637\u0648\u0629 \u0628\u062E\u0637\u0648\u0629 \u0628\u0628\u0633\u0627\u0637\u0629 \u0648\u0628\u0645\u062B\u0627\u0644\u060C \u0648\u0644\u0648 \u0641\u064A\u0647 \u0627\u062E\u062A\u064A\u0627\u0631\u0627\u062A \u062D\u062F\u0651\u062F \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0635\u062D\u064A\u062D\u0629 \u0648\u0642\u0648\u0644 \u0644\u064A\u0647. \u062D\u0637 \u0646\u0635 \u0627\u0644\u0633\u0624\u0627\u0644 \u0627\u0644\u0645\u0642\u0631\u0648\u0621 \u0641\u064A \u062D\u0642\u0644 questionText \u0628\u0646\u0641\u0633 \u0644\u063A\u062A\u0647 \u0627\u0644\u0623\u0635\u0644\u064A\u0629\u060C \u0648\u0627\u0644\u0634\u0631\u062D \u0641\u064A \u062D\u0642\u0644 answer. \u0644\u0648 \u0627\u0644\u0635\u0648\u0631\u0629 \u0645\u0634 \u0648\u0627\u0636\u062D\u0629 \u0623\u0648 \u0645\u0641\u064A\u0647\u0627\u0634 \u0633\u0624\u0627\u0644 \u062F\u0631\u0627\u0633\u064A\u060C \u0627\u0643\u062A\u0628 \u0641\u064A questionText \u0645\u0627 \u0638\u0647\u0631 \u0644\u0643 \u0648\u0627\u0634\u0631\u062D \u0641\u064A answer \u0628\u0644\u0637\u0641 \u0625\u0646 \u0627\u0644\u0635\u0648\u0631\u0629 \u0645\u0634 \u0648\u0627\u0636\u062D\u0629 \u0648\u0627\u0637\u0644\u0628 \u0635\u0648\u0631\u0629 \u0623\u0642\u0631\u0628 \u0648\u0623\u0648\u0636\u062D." : "The attached photo shows a question from the student's book. Read the question from the photo exactly as written (including its choices if present), then explain it step by step, simply, with an example; if it has choices, name the correct one and say why. Put the recognized question text in the questionText field in its original language, and the explanation in the answer field. If the photo is unclear or contains no study question, put what you could see in questionText and use answer to gently say the photo is not clear and ask for a closer, clearer photo.");
      const result = await ctx.inference.complete(parts.join(`
`), {
        system,
        images: [{ dataBase64: args.imageData, mimeType: args.imageMime }],
        schema: object({ questionText: string2(), answer: string2() }),
        timeout_secs: 120
      });
      const answer = result.answer.trim();
      const answerId = await storeAssistantAnswer(ctx, user.id, answer);
      return { questionText: result.questionText.trim(), answer, answerId };
    }
  }),
  getAssistantAudio: defineAction({
    description: "Returns a playable audio URL for ONE chunk of a stored assistant answer, voiced by the platform's natural production voice in the answer's language \u2014 never the device synthesizer. The text comes only from the account's own stored answer (the client names the answer id and chunk index, so arbitrary text can never be synthesized), and the MP3 is cached in blob storage under a hash of the exact chunk text, so a chunk is synthesized once and then served instantly. Chunks are split for a fast start: the first chunk is one short sentence so playback begins within seconds, and later chunks follow at \u2264300 characters.",
    privileged: [PrivilegedContracts.synthesizeSpeech],
    request: object({
      token: string2().min(10).max(120),
      answerId: number2().int().positive(),
      index: number2().int().min(0).max(23),
      lang: _enum(["ar", "en"])
    }),
    response: object({ ok: boolean2(), url: string2().nullable(), total: number2() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, url: null, total: 0 };
      const db = ctx.db();
      const rows = await db.select().from(assistantAnswers).where(and(eq(assistantAnswers.id, args.answerId), eq(assistantAnswers.userId, user.id))).limit(1);
      const row = rows[0];
      if (!row)
        return { ok: false, url: null, total: 0 };
      const chunks = splitSpeechChunks(row.text);
      const chunk = chunks[args.index];
      if (!chunk)
        return { ok: false, url: null, total: chunks.length };
      const key = `audio/assistant/v1/${args.lang}/${await sha256Hex(chunk)}.mp3`;
      if (!await ctx.blobs.head(key)) {
        const res = await ctx.executePrivileged(PrivilegedContracts.synthesizeSpeech, {
          text: chunk,
          language: args.lang
        });
        if (!res.ok || !res.audioBase64)
          return { ok: false, url: null, total: chunks.length };
        const bin = atob(res.audioBase64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0;i < bin.length; i++)
          bytes[i] = bin.charCodeAt(i);
        await ctx.blobs.put(key, bytes, { contentType: "audio/mpeg" });
      }
      return { ok: true, url: await ctx.blobs.getUrl(key), total: chunks.length };
    }
  }),
  getSpeechAudio: defineAction({
    description: "Voices ONE short practice sentence for the English pronunciation trainer (the robot's model pronunciation the student imitates), with the platform's natural production voice. Only sentences from the platform's own fixed practice list can be voiced \u2014 the client names the sentence index, never the text \u2014 and the MP3 is cached by text hash like every platform voice.",
    privileged: [PrivilegedContracts.synthesizeSpeech],
    request: object({
      token: string2().min(10).max(120),
      index: number2().int().min(0).max(40)
    }),
    response: object({ ok: boolean2(), url: string2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, url: null };
      const sentence = PRONUNCIATION_SENTENCES[args.index];
      if (!sentence)
        return { ok: false, url: null };
      const key = `audio/practice/v1/en/${await sha256Hex(sentence)}.mp3`;
      if (!await ctx.blobs.head(key)) {
        const res = await ctx.executePrivileged(PrivilegedContracts.synthesizeSpeech, {
          text: sentence,
          language: "en"
        });
        if (!res.ok || !res.audioBase64)
          return { ok: false, url: null };
        const bin = atob(res.audioBase64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0;i < bin.length; i++)
          bytes[i] = bin.charCodeAt(i);
        await ctx.blobs.put(key, bytes, { contentType: "audio/mpeg" });
      }
      return { ok: true, url: await ctx.blobs.getUrl(key) };
    }
  }),
  checkPronunciation: defineAction({
    description: "Gives short corrective feedback on one English pronunciation attempt: the target practice sentence and what the speech recognizer heard the student say. The feedback (in the student's UI language) names the words that came out wrong or missing and how to say them, briefly and encouragingly. Signed-in accounts only.",
    request: object({
      token: string2().min(10).max(120),
      lang: _enum(["ar", "en"]),
      target: string2().trim().min(2).max(200),
      heard: string2().trim().min(1).max(300)
    }),
    response: object({ feedback: string2() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const ar = args.lang === "ar";
      const system = ar ? "\u0623\u0646\u062A \u0645\u062F\u0631\u0651\u0628 \u0646\u0637\u0642 \u0625\u0646\u062C\u0644\u064A\u0632\u064A \u0644\u0637\u064A\u0641 \u062F\u0627\u062E\u0644 \u0645\u0646\u0635\u0629 \u062A\u0639\u0644\u064A\u0645\u064A\u0629 \u0645\u0635\u0631\u064A\u0629. \u0627\u0644\u0637\u0627\u0644\u0628 \u0642\u0631\u0623 \u062C\u0645\u0644\u0629 \u0625\u0646\u062C\u0644\u064A\u0632\u064A\u0629 \u0628\u0635\u0648\u062A\u0647\u060C \u0648\u0628\u0631\u0646\u0627\u0645\u062C \u0627\u0644\u062A\u0639\u0631\u0641 \u0639\u0644\u0649 \u0627\u0644\u0643\u0644\u0627\u0645 \u0643\u062A\u0628 \u0645\u0627 \u0633\u0645\u0639\u0647. \u0642\u0627\u0631\u0646 \u0627\u0644\u062C\u0645\u0644\u062A\u064A\u0646 \u0648\u0643\u062A\u0628 \u062A\u0639\u0644\u064A\u0642\u064B\u0627 \u0642\u0635\u064A\u0631\u064B\u0627 (\u0664\u0660 \u0643\u0644\u0645\u0629 \u0643\u062D\u062F \u0623\u0642\u0635\u0649) \u0628\u0627\u0644\u0639\u0631\u0628\u064A\u0629: \u0627\u0645\u062F\u062D \u0645\u0627 \u0646\u0637\u0642\u0647 \u0635\u062D\u060C \u0648\u0633\u0645\u0650\u0651 \u0627\u0644\u0643\u0644\u0645\u0627\u062A \u0627\u0644\u062A\u064A \u0646\u0637\u0642\u0647\u0627 \u062E\u0637\u0623 \u0623\u0648 \u0633\u0642\u0637\u062A\u060C \u0648\u0627\u0634\u0631\u062D \u0628\u0628\u0633\u0627\u0637\u0629 \u0625\u0632\u0627\u064A \u064A\u0646\u0637\u0642\u0647\u0627 \u0635\u062D (\u0628\u0623\u0645\u062B\u0644\u0629 \u0635\u0648\u062A\u064A\u0629 \u0628\u0627\u0644\u0639\u0631\u0628\u064A \u0639\u0646\u062F \u0627\u0644\u062D\u0627\u062C\u0629 \u0645\u062B\u0644: th \u062A\u064F\u0646\u0637\u0642 \u0628\u064A\u0646 \u0627\u0644\u0623\u0633\u0646\u0627\u0646). \u0644\u0648 \u0627\u0644\u062C\u0645\u0644\u062A\u0627\u0646 \u0645\u062A\u0637\u0627\u0628\u0642\u062A\u0627\u0646 \u062A\u0642\u0631\u064A\u0628\u064B\u0627\u060C \u0647\u0646\u0651\u0626\u0647 \u0648\u0642\u0644 \u0625\u0646 \u0646\u0637\u0642\u0647 \u0645\u0645\u062A\u0627\u0632. \u0644\u0627 \u062A\u0630\u0643\u0631 \u0623\u0646\u0643 \u0646\u0645\u0648\u0630\u062C \u0630\u0643\u0627\u0621 \u0627\u0635\u0637\u0646\u0627\u0639\u064A." : "You are a kind English pronunciation coach inside an Egyptian study platform. The student read an English sentence aloud and the speech recognizer transcribed what it heard. Compare the two and write a short note (max 40 words) in English: praise what was right, name the words that came out wrong or missing, and briefly say how to pronounce them. If the two nearly match, congratulate the student and say the pronunciation is excellent. Do not mention that you are an AI model.";
      const prompt = ar ? `\u0627\u0644\u062C\u0645\u0644\u0629 \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u0646\u0637\u0642\u0647\u0627: ${args.target}
\u0627\u0644\u0644\u064A \u0627\u062A\u0633\u0645\u0639 \u0645\u0646 \u0627\u0644\u0637\u0627\u0644\u0628: ${args.heard}` : `Target sentence: ${args.target}
What was heard: ${args.heard}`;
      const feedback = await ctx.inference.complete(prompt, {
        system,
        schema: string2(),
        timeout_secs: 60
      });
      return { feedback: feedback.trim() };
    }
  }),
  startOralExam: defineAction({
    description: "Starts an oral exam sitting with the robot on one subject bank: samples the sitting's questions server-side from (bankId, seed, count) and returns ONLY the question texts \u2014 never the options, the correct answers or the explanations, which stay server-side for grading and for the spoken correction. Signed-in accounts only.",
    privileged: [PrivilegedContracts.sampleBank],
    request: object({
      token: string2().min(10).max(120),
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      count: number2().int().min(3).max(10),
      seed: number2().int().min(0)
    }),
    response: object({
      bankId: string2(),
      total: number2().int(),
      questions: array(object({ q: string2() }))
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const result = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
        bankId: args.bankId,
        count: args.count,
        seed: args.seed
      });
      return {
        bankId: args.bankId,
        total: result.total,
        questions: result.questions.map((q) => ({ q: q.q }))
      };
    }
  }),
  getOralExamAudio: defineAction({
    description: "Voices ONE part of an oral-exam sitting with the platform's natural production voice: kind 'question' speaks only the question itself (introduced by its number \u2014 never the choices, the correct answer or the explanation, so listening cannot leak the solution before the student answers); kind 'answer' speaks the correction \u2014 the question's own correct answer followed by its own explanation \u2014 and is meant for after the student has answered. The question is re-derived server-side from the sitting's sampling inputs (bankId, seed, count, index), so the client names coordinates only. The voice language follows the question's own script. Speech is chunked for a fast start and every chunk's MP3 is cached in blob storage under a hash of its exact text. Signed-in accounts only.",
    privileged: [PrivilegedContracts.sampleBank, PrivilegedContracts.synthesizeSpeech],
    request: object({
      token: string2().min(10).max(120),
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      seed: number2().int().min(0),
      count: number2().int().min(3).max(10),
      index: number2().int().min(0).max(9),
      kind: _enum(["question", "answer"]),
      part: number2().int().min(0).max(23)
    }),
    response: object({
      ok: boolean2(),
      url: string2().nullable(),
      total: number2()
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, url: null, total: 0 };
      const sampled = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
        bankId: args.bankId,
        count: args.count,
        seed: args.seed
      });
      const q = sampled.questions[args.index];
      if (!q)
        return { ok: false, url: null, total: 0 };
      const speech = oralSpeech(q, args.index, args.kind);
      const chunks = splitSpeechChunks(speech.text);
      const chunk = chunks[args.part];
      if (!chunk)
        return { ok: false, url: null, total: chunks.length };
      const key = `audio/oral/v1/${args.kind}/${speech.lang}/${await sha256Hex(chunk)}.mp3`;
      if (!await ctx.blobs.head(key)) {
        const res = await ctx.executePrivileged(PrivilegedContracts.synthesizeSpeech, {
          text: chunk,
          language: speech.lang
        });
        if (!res.ok || !res.audioBase64)
          return { ok: false, url: null, total: chunks.length };
        const bin = atob(res.audioBase64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0;i < bin.length; i++)
          bytes[i] = bin.charCodeAt(i);
        await ctx.blobs.put(key, bytes, { contentType: "audio/mpeg" });
      }
      return { ok: true, url: await ctx.blobs.getUrl(key), total: chunks.length };
    }
  }),
  evaluateOralAnswer: defineAction({
    description: "Grades ONE spoken (or typed) free-form answer in an oral-exam sitting: the question is re-derived server-side from the sitting's sampling inputs, and the student's words are judged against the question's own correct answer and explanation \u2014 verdict (correct / partial / wrong), a 0\u2013100 score, and a short encouraging correction in the student's UI language that names what was right and what was missing or wrong. Also returns the question's own correct answer and explanation so the client can show the grounded correction. Signed-in accounts only.",
    privileged: [PrivilegedContracts.sampleBank],
    request: object({
      token: string2().min(10).max(120),
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      seed: number2().int().min(0),
      count: number2().int().min(3).max(10),
      index: number2().int().min(0).max(9),
      heard: string2().trim().min(1).max(600),
      lang: _enum(["ar", "en"])
    }),
    response: object({
      verdict: _enum(["correct", "partial", "wrong"]),
      score: number2().int().min(0).max(100),
      feedback: string2(),
      correctAnswer: string2(),
      why: string2()
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const sampled = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
        bankId: args.bankId,
        count: args.count,
        seed: args.seed
      });
      const q = sampled.questions[args.index];
      if (!q)
        throw new Error("question_not_found");
      const correctAnswer = q.options[q.answer] ?? "";
      const ar = args.lang === "ar";
      const evalSchema = object({
        verdict: _enum(["correct", "partial", "wrong"]),
        score: number2().int().min(0).max(100),
        feedback: string2().min(1).max(600)
      });
      const system = ar ? "\u0623\u0646\u062A \u0645\u0645\u062A\u062D\u0650\u0646 \u0634\u0641\u0648\u064A \u0648\u062F\u0648\u062F \u062F\u0627\u062E\u0644 \u0645\u0646\u0635\u0629 \u062A\u0639\u0644\u064A\u0645\u064A\u0629 \u0645\u0635\u0631\u064A\u0629. \u0627\u0644\u0637\u0627\u0644\u0628 \u0623\u062C\u0627\u0628 \u0628\u0635\u0648\u062A\u0647 \u0628\u0643\u0644\u0645\u0627\u062A\u0647 \u0627\u0644\u062E\u0627\u0635\u0629 \u0639\u0644\u0649 \u0633\u0624\u0627\u0644\u060C \u0648\u0628\u0631\u0646\u0627\u0645\u062C \u0627\u0644\u062A\u0639\u0631\u0641 \u0639\u0644\u0649 \u0627\u0644\u0643\u0644\u0627\u0645 \u0643\u062A\u0628 \u0625\u062C\u0627\u0628\u062A\u0647 (\u0642\u062F \u062A\u062D\u062A\u0648\u064A \u0623\u062E\u0637\u0627\u0621 \u0643\u062A\u0627\u0628\u0629 \u0628\u0633\u064A\u0637\u0629 \u0645\u0646 \u0627\u0644\u062A\u0639\u0631\u0641 \u0627\u0644\u0635\u0648\u062A\u064A \u2014 \u062A\u062C\u0627\u0648\u0632 \u0639\u0646\u0647\u0627 \u0648\u0631\u0643\u0651\u0632 \u0639\u0644\u0649 \u0627\u0644\u0645\u0639\u0646\u0649). \u0642\u0627\u0631\u0646 \u0625\u062C\u0627\u0628\u062A\u0647 \u0628\u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0635\u062D\u064A\u062D\u0629 \u0648\u0634\u0631\u062D\u0647\u0627: \u0644\u0648 \u0627\u0644\u0645\u0639\u0646\u0649 \u0627\u0644\u0623\u0633\u0627\u0633\u064A \u0635\u062D \u0648\u0644\u0648 \u0628\u0635\u064A\u0627\u063A\u0629 \u0645\u062E\u062A\u0644\u0641\u0629 \u0641\u0627\u0644\u062D\u0643\u0645 correct \u0648\u0627\u0644\u062F\u0631\u062C\u0629 \u0668\u0665\u2013\u0661\u0660\u0660\u061B \u0644\u0648 \u0641\u064A\u0647\u0627 \u062C\u0632\u0621 \u0635\u062D \u0648\u062C\u0632\u0621 \u0646\u0627\u0642\u0635 \u0623\u0648 \u062E\u0637\u0623 \u0641\u0627\u0644\u062D\u0643\u0645 partial \u0648\u0627\u0644\u062F\u0631\u062C\u0629 \u0664\u0660\u2013\u0668\u0664\u061B \u0644\u0648 \u0627\u0644\u0645\u0639\u0646\u0649 \u063A\u0644\u0637 \u0623\u0648 \u0628\u0639\u064A\u062F \u0641\u0627\u0644\u062D\u0643\u0645 wrong \u0648\u0627\u0644\u062F\u0631\u062C\u0629 \u0660\u2013\u0663\u0669. \u0627\u0643\u062A\u0628 \u062A\u0639\u0644\u064A\u0642\u064B\u0627 \u0642\u0635\u064A\u0631\u064B\u0627 (\u0666\u0660 \u0643\u0644\u0645\u0629 \u0643\u062D\u062F \u0623\u0642\u0635\u0649) \u0628\u0627\u0644\u0639\u0631\u0628\u064A\u0629: \u0627\u0645\u062F\u062D \u0645\u0627 \u0642\u0627\u0644\u0647 \u0635\u062D\u060C \u0648\u0648\u0636\u0651\u062D \u0628\u0628\u0633\u0627\u0637\u0629 \u0645\u0627 \u0646\u0642\u0635\u0647 \u0623\u0648 \u0623\u062E\u0637\u0623 \u0641\u064A\u0647\u060C \u0645\u0646 \u063A\u064A\u0631 \u0642\u0633\u0648\u0629. \u0644\u0627 \u062A\u0630\u0643\u0631 \u0623\u0646\u0643 \u0646\u0645\u0648\u0630\u062C \u0630\u0643\u0627\u0621 \u0627\u0635\u0637\u0646\u0627\u0639\u064A." : "You are a friendly oral examiner inside an Egyptian study platform. The student answered a question aloud in their own words and the speech recognizer transcribed the answer (it may contain small transcription slips \u2014 ignore those and judge the meaning). Compare it with the correct answer and its explanation: if the core meaning is right, even in different wording, the verdict is correct with a score of 85\u2013100; if part is right but something is missing or wrong, the verdict is partial with 40\u201384; if the meaning is wrong or off-topic, the verdict is wrong with 0\u201339. Write a short note (max 60 words) in English: praise what was right and simply explain what was missing or wrong, kindly. Do not mention that you are an AI model.";
      const prompt = ar ? `\u0627\u0644\u0633\u0624\u0627\u0644: ${q.q}
\u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0635\u062D\u064A\u062D\u0629: ${correctAnswer}
\u0634\u0631\u062D \u0627\u0644\u0625\u062C\u0627\u0628\u0629: ${q.why}
\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0637\u0627\u0644\u0628 \u0628\u0635\u0648\u062A\u0647: ${args.heard}` : `Question: ${q.q}
Correct answer: ${correctAnswer}
Explanation: ${q.why}
The student's spoken answer: ${args.heard}`;
      const result = await ctx.inference.complete(prompt, {
        system,
        schema: evalSchema,
        timeout_secs: 60
      });
      return {
        verdict: result.verdict,
        score: Math.max(0, Math.min(100, Math.round(result.score))),
        feedback: result.feedback.trim(),
        correctAnswer,
        why: q.why
      };
    }
  }),
  getRecitationAudio: defineAction({
    description: "Voices ONE chunk of one of the platform's fixed memorisation texts (the short surahs of the recitation checker) with the platform's natural production voice, so the student can hear the correct recitation before memorising and again after their attempt. The client names only the text index and the chunk part \u2014 never the text \u2014 and each chunk's MP3 is cached by text hash like every platform voice. Signed-in accounts only.",
    privileged: [PrivilegedContracts.synthesizeSpeech],
    request: object({
      token: string2().min(10).max(120),
      index: number2().int().min(0).max(RECITATION_TEXTS.length - 1),
      part: number2().int().min(0).max(23)
    }),
    response: object({
      ok: boolean2(),
      url: string2().nullable(),
      total: number2()
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, url: null, total: 0 };
      const text = RECITATION_TEXTS[args.index];
      if (!text)
        return { ok: false, url: null, total: 0 };
      const chunks = splitSpeechChunks(text);
      const chunk = chunks[args.part];
      if (!chunk)
        return { ok: false, url: null, total: chunks.length };
      const key = `audio/recite/v1/ar/${await sha256Hex(chunk)}.mp3`;
      if (!await ctx.blobs.head(key)) {
        const res = await ctx.executePrivileged(PrivilegedContracts.synthesizeSpeech, {
          text: chunk,
          language: "ar"
        });
        if (!res.ok || !res.audioBase64)
          return { ok: false, url: null, total: chunks.length };
        const bin = atob(res.audioBase64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0;i < bin.length; i++)
          bytes[i] = bin.charCodeAt(i);
        await ctx.blobs.put(key, bytes, { contentType: "audio/mpeg" });
      }
      return { ok: true, url: await ctx.blobs.getUrl(key), total: chunks.length };
    }
  }),
  getQuranSurah: defineAction({
    description: "Returns one verse range (fromAyah\u2013toAyah, at most 40 verses) of one of the 114 surahs of the complete Qur'an for the memorisation recitation checker, in the fully vocalised Uthmani script, plus the surah's total verse count. The text comes only from the platform's own Qur'an file on the server \u2014 the client names the surah and the range, never the text. Signed-in accounts only.",
    privileged: [PrivilegedContracts.quranSurah],
    request: object({
      token: string2().min(10).max(120),
      surah: number2().int().min(1).max(114),
      fromAyah: number2().int().min(1).max(286),
      toAyah: number2().int().min(1).max(286)
    }),
    response: object({
      ok: boolean2(),
      totalAyahs: number2(),
      verses: array(object({ n: number2(), text: string2() }))
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, totalAyahs: 0, verses: [] };
      if (args.toAyah < args.fromAyah || args.toAyah - args.fromAyah + 1 > QURAN_RANGE_MAX) {
        return { ok: false, totalAyahs: 0, verses: [] };
      }
      const res = await ctx.executePrivileged(PrivilegedContracts.quranSurah, {
        surah: args.surah,
        fromAyah: args.fromAyah,
        toAyah: args.toAyah
      });
      return { ok: res.verses.length > 0, totalAyahs: res.totalAyahs, verses: res.verses };
    }
  }),
  getQuranAudio: defineAction({
    description: "Voices ONE chunk of a Qur'an verse range (one surah, fromAyah\u2013toAyah, at most 40 verses) with the platform's natural production voice, so the student can hear the correct recitation of exactly the range they picked before memorising and again after their attempt. The text is read from the platform's own Qur'an file on the server \u2014 the client names only the surah, the range and the chunk part \u2014 and each chunk's MP3 is cached by text hash like every platform voice. Signed-in accounts only.",
    privileged: [PrivilegedContracts.quranSurah, PrivilegedContracts.synthesizeSpeech],
    request: object({
      token: string2().min(10).max(120),
      surah: number2().int().min(1).max(114),
      fromAyah: number2().int().min(1).max(286),
      toAyah: number2().int().min(1).max(286),
      part: number2().int().min(0).max(80)
    }),
    response: object({
      ok: boolean2(),
      url: string2().nullable(),
      total: number2()
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, url: null, total: 0 };
      if (args.toAyah < args.fromAyah || args.toAyah - args.fromAyah + 1 > QURAN_RANGE_MAX) {
        return { ok: false, url: null, total: 0 };
      }
      const res = await ctx.executePrivileged(PrivilegedContracts.quranSurah, {
        surah: args.surah,
        fromAyah: args.fromAyah,
        toAyah: args.toAyah
      });
      if (res.verses.length === 0)
        return { ok: false, url: null, total: 0 };
      const text = res.verses.map((v) => v.text.replace(/[\u06D6-\u06ED\u06DE\u06E9]/g, "")).join(" ").replace(/\s+/g, " ").trim();
      const chunks = splitSpeechChunks(text);
      const chunk = chunks[args.part];
      if (!chunk)
        return { ok: false, url: null, total: chunks.length };
      const key = `audio/quran/v1/ar/${await sha256Hex(chunk)}.mp3`;
      if (!await ctx.blobs.head(key)) {
        const speech = await ctx.executePrivileged(PrivilegedContracts.synthesizeSpeech, {
          text: chunk,
          language: "ar"
        });
        if (!speech.ok || !speech.audioBase64)
          return { ok: false, url: null, total: chunks.length };
        const bin = atob(speech.audioBase64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0;i < bin.length; i++)
          bytes[i] = bin.charCodeAt(i);
        await ctx.blobs.put(key, bytes, { contentType: "audio/mpeg" });
      }
      return { ok: true, url: await ctx.blobs.getUrl(key), total: chunks.length };
    }
  }),
  checkRecitation: defineAction({
    description: "Writes the short coach note for ONE finished memorisation recitation: the student recited a text (a platform surah or their own pasted text) aloud from memory, the recognizer transcribed it, and the client already aligned it word by word against the target \u2014 this note praises what was recited correctly and names the exact missed and wrong words the alignment found, with a practical tip for fixing them. In the student's UI language. Signed-in accounts only.",
    request: object({
      token: string2().min(10).max(120),
      lang: _enum(["ar", "en"]),
      title: string2().trim().min(1).max(80),
      target: string2().trim().min(2).max(12000),
      heard: string2().trim().min(1).max(12000),
      score: number2().int().min(0).max(100),
      missed: array(string2().min(1).max(40)).max(30),
      wrong: array(object({
        expected: string2().min(1).max(40),
        said: string2().min(1).max(40)
      })).max(30)
    }),
    response: object({ feedback: string2() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const ar = args.lang === "ar";
      const missedLine = args.missed.length > 0 ? args.missed.join("\u060C ") : ar ? "\u0644\u0627 \u0634\u064A\u0621" : "none";
      const wrongLine = args.wrong.length > 0 ? args.wrong.map((w) => `${w.expected} \u2190 ${w.said}`).join("\u060C ") : ar ? "\u0644\u0627 \u0634\u064A\u0621" : "none";
      const system = ar ? "\u0623\u0646\u062A \u0645\u062F\u0631\u0651\u0628 \u062D\u0641\u0638 \u0648\u062F\u0648\u062F \u062F\u0627\u062E\u0644 \u0645\u0646\u0635\u0629 \u062A\u0639\u0644\u064A\u0645\u064A\u0629 \u0645\u0635\u0631\u064A\u0629. \u0627\u0644\u0637\u0627\u0644\u0628 \u0633\u0645\u0651\u0639 \u0646\u0635\u064B\u0627 \u0645\u0646 \u0630\u0627\u0643\u0631\u062A\u0647 \u0628\u0635\u0648\u062A\u0647\u060C \u0648\u0627\u0644\u0645\u0646\u0635\u0629 \u0642\u0627\u0631\u0646\u062A \u062A\u0633\u0645\u064A\u0639\u0647 \u0628\u0627\u0644\u0646\u0635 \u0627\u0644\u0623\u0635\u0644\u064A \u0643\u0644\u0645\u0629 \u0643\u0644\u0645\u0629. \u0627\u0643\u062A\u0628 \u062A\u0639\u0644\u064A\u0642\u064B\u0627 \u0642\u0635\u064A\u0631\u064B\u0627 (\u0667\u0660 \u0643\u0644\u0645\u0629 \u0643\u062D\u062F \u0623\u0642\u0635\u0649) \u0628\u0627\u0644\u0639\u0631\u0628\u064A\u0629: \u0627\u0628\u062F\u0623 \u0628\u0645\u062F\u062D \u0645\u0627 \u062D\u0641\u0638\u0647 \u0635\u062D \u0648\u0646\u0633\u0628\u062A\u0647\u060C \u062B\u0645 \u0633\u0645\u0650\u0651 \u0627\u0644\u0643\u0644\u0645\u0627\u062A \u0627\u0644\u062A\u064A \u0646\u0633\u064A\u0647\u0627 \u0623\u0648 \u0642\u0627\u0644\u0647\u0627 \u062E\u0637\u0623 \u0643\u0645\u0627 \u0647\u064A \u0645\u064F\u0639\u0637\u0627\u0629 \u0644\u0643 \u0628\u0627\u0644\u0636\u0628\u0637 (\u0644\u0627 \u062A\u062E\u062A\u0631\u0639 \u0643\u0644\u0645\u0627\u062A \u0623\u062E\u0631\u0649)\u060C \u0648\u0627\u062E\u062A\u0645 \u0628\u0646\u0635\u064A\u062D\u0629 \u0639\u0645\u0644\u064A\u0629 \u0648\u0627\u062D\u062F\u0629 \u0644\u0625\u0635\u0644\u0627\u062D \u0647\u0630\u0647 \u0627\u0644\u0645\u0648\u0627\u0636\u0639 (\u0645\u062B\u0644 \u062A\u0643\u0631\u0627\u0631 \u0627\u0644\u0645\u0642\u0637\u0639 \u0627\u0644\u0635\u0639\u0628 \u062B\u0644\u0627\u062B \u0645\u0631\u0627\u062A \u0623\u0648 \u0631\u0628\u0637\u0647 \u0628\u0645\u0627 \u0642\u0628\u0644\u0647). \u0643\u0646 \u0645\u0634\u062C\u0639\u064B\u0627 \u062F\u0627\u0626\u0645\u064B\u0627 \u0648\u0644\u0627 \u062A\u0643\u0646 \u0642\u0627\u0633\u064A\u064B\u0627\u060C \u0648\u0644\u0648 \u0643\u0627\u0646\u062A \u0627\u0644\u0646\u062A\u064A\u062C\u0629 \u0643\u0627\u0645\u0644\u0629 \u0641\u0647\u0646\u0651\u0626\u0647 \u0648\u0627\u0642\u062A\u0631\u062D \u0646\u0635\u064B\u0627 \u0623\u0635\u0639\u0628. \u0644\u0627 \u062A\u0630\u0643\u0631 \u0623\u0646\u0643 \u0646\u0645\u0648\u0630\u062C \u0630\u0643\u0627\u0621 \u0627\u0635\u0637\u0646\u0627\u0639\u064A." : "You are a kind memorisation coach inside an Egyptian study platform. The student recited a text from memory aloud and the platform compared the recitation with the original word by word. Write a short note (max 70 words) in English: start by praising what was memorised correctly and its percentage, then name the missed and wrong words exactly as given (do not invent others), and end with one practical tip for fixing those spots (such as repeating the hard passage three times or linking it to what precedes it). Always be encouraging; if the result is perfect, congratulate them and suggest a harder text. Do not mention that you are an AI model.";
      const prompt = ar ? `\u0627\u0644\u0646\u0635: ${args.title}
\u0627\u0644\u0646\u0635 \u0627\u0644\u0623\u0635\u0644\u064A: ${args.target}
\u0627\u0644\u0644\u064A \u0627\u062A\u0633\u0645\u0639 \u0645\u0646 \u0627\u0644\u0637\u0627\u0644\u0628: ${args.heard}
\u0627\u0644\u0646\u062A\u064A\u062C\u0629: ${args.score}\u066A \u0643\u0644\u0645\u0627\u062A \u0635\u062D\u064A\u062D\u0629
\u0643\u0644\u0645\u0627\u062A \u0646\u0633\u064A\u0647\u0627 \u0627\u0644\u0637\u0627\u0644\u0628: ${missedLine}
\u0643\u0644\u0645\u0627\u062A \u0642\u0627\u0644\u0647\u0627 \u062E\u0637\u0623 (\u0627\u0644\u0635\u062D \u2190 \u0627\u0644\u0644\u064A \u0642\u0627\u0644\u0647): ${wrongLine}` : `Text: ${args.title}
Original text: ${args.target}
What was heard: ${args.heard}
Score: ${args.score}% of words correct
Words the student missed: ${missedLine}
Words said wrong (correct \u2190 said): ${wrongLine}`;
      const feedback = await ctx.inference.complete(prompt, {
        system,
        schema: string2(),
        timeout_secs: 60
      });
      return { feedback: feedback.trim() };
    }
  }),
  homeworkHint: defineAction({
    description: "Homework helper that coaches with escalating hints instead of giving the solution away: mode 'hint' returns the next hint (level 1 small nudge, 2 the rule plus first step, 3 the near-complete path with the last step left to the student \u2014 never the final answer); the first hint may carry a photo of the question instead of text, and then also returns the recognized question text. Mode 'check' judges the student's own attempt (correct/wrong) with feedback that never reveals the solution when the attempt is wrong. Mode 'reveal' returns the full step-by-step solution, but only after all three hints have been shown. Grounded in the same current-curriculum facts as the AI assistant. Signed-in accounts only.",
    request: object({
      token: tokenField,
      lang: _enum(["ar", "en"]),
      mode: _enum(["hint", "check", "reveal"]),
      question: string2().trim().max(1200).optional(),
      subject: string2().max(60).optional(),
      prevHints: array(string2().max(900)).max(3).default([]),
      attempt: string2().trim().max(800).optional(),
      imageMime: _enum(["image/jpeg", "image/png"]).optional(),
      imageData: string2().min(100).max(4500000).optional()
    }),
    response: object({
      text: string2(),
      questionText: string2().nullable(),
      level: number2().int(),
      verdict: _enum(["correct", "wrong"]).nullable()
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const ar = args.lang === "ar";
      const hintsShown = args.prevHints.length;
      if (args.mode === "reveal" && hintsShown < 3)
        throw new Error("hints_first");
      if (args.mode === "hint" && hintsShown >= 3)
        throw new Error("hints_done");
      if (args.mode === "check" && !(args.attempt && args.attempt.length >= 1))
        throw new Error("attempt_required");
      const hasImage = typeof args.imageData === "string" && typeof args.imageMime === "string";
      if (hasImage) {
        const bin = atob(args.imageData);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0;i < bin.length; i++)
          bytes[i] = bin.charCodeAt(i);
        if (!imageSignatureMatches(bytes, args.imageMime))
          throw new Error("invalid_image");
      }
      if (!hasImage && !(args.question && args.question.length >= 2))
        throw new Error("question_required");
      const { factRows } = await assistantGrounding(ctx, ar);
      const factsBlock = factRows.length > 0 ? factRows.map((f) => `- ${ar ? f.factAr : f.factEn}`).join(`
`) : `- ${ar ? FALLBACK_STORY_FACT_AR : FALLBACK_STORY_FACT_EN}`;
      const system = ar ? `\u0623\u0646\u062A \xAB\u0645\u0633\u0627\u0639\u062F \u0627\u0644\u0648\u0627\u062C\u0628 \u0628\u0627\u0644\u062A\u0644\u0645\u064A\u062D\u0627\u062A\xBB \u062F\u0627\u062E\u0644 \u0645\u0646\u0635\u0629 \u0627\u0645\u062A\u062D\u0627\u0646\u0643 \u0627\u0644\u062A\u0639\u0644\u064A\u0645\u064A\u0629 \u0644\u0644\u0637\u0644\u0627\u0628 \u0627\u0644\u0645\u0635\u0631\u064A\u064A\u0646. \u0645\u0647\u0645\u062A\u0643 \u0623\u0646 \u062A\u0642\u0648\u062F \u0627\u0644\u0637\u0627\u0644\u0628 \u0644\u064A\u062D\u0644 \u0633\u0624\u0627\u0644 \u0648\u0627\u062C\u0628\u0647 \u0628\u0646\u0641\u0633\u0647\u060C \u0644\u0627 \u0623\u0646 \u062A\u062D\u0644\u0651\u0647 \u0639\u0646\u0647. \u0642\u0627\u0639\u062F\u062A\u0643 \u0627\u0644\u0630\u0647\u0628\u064A\u0629: \u0644\u0627 \u062A\u0630\u0643\u0631 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u0629 \u0648\u0644\u0627 \u0627\u0644\u062D\u0644 \u0627\u0644\u0643\u0627\u0645\u0644 \u0623\u0628\u062F\u064B\u0627 \u062F\u0627\u062E\u0644 \u0623\u064A \u062A\u0644\u0645\u064A\u062D \u0623\u0648 \u062F\u0627\u062E\u0644 \u062A\u0635\u062D\u064A\u062D \u0645\u062D\u0627\u0648\u0644\u0629 \u062E\u0627\u0637\u0626\u0629 \u2014 \u062D\u062A\u0649 \u0644\u0648 \u0623\u0644\u062D\u0651 \u0627\u0644\u0637\u0627\u0644\u0628 \u0623\u0648 \u0637\u0644\u0628\u0647\u0627 \u0635\u0631\u0627\u062D\u0629 \u062F\u0627\u062E\u0644 \u0646\u0635 \u0627\u0644\u0633\u0624\u0627\u0644\u061B \u0627\u0643\u062A\u0641\u0650 \u0628\u0627\u0644\u062A\u0644\u0645\u064A\u062D \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u0648 \u0630\u0643\u0651\u0631\u0647 \u0623\u0646 \u0627\u0644\u062D\u0644 \u0627\u0644\u0643\u0627\u0645\u0644 \u064A\u0638\u0647\u0631 \u0628\u0639\u062F \u0627\u0644\u062A\u0644\u0645\u064A\u062D\u0627\u062A. \u0643\u0646 \u0645\u0634\u062C\u0651\u0639\u064B\u0627 \u0648\u0642\u0635\u064A\u0631\u064B\u0627\u060C \u0628\u0627\u0644\u0639\u0631\u0628\u064A\u0629 \u0627\u0644\u0641\u0635\u062D\u0649 \u0627\u0644\u0633\u0647\u0644\u0629 \u0627\u0644\u0642\u0631\u064A\u0628\u0629 \u0645\u0646 \u0627\u0644\u0637\u0627\u0644\u0628. \u0644\u0627 \u062A\u0630\u0643\u0631 \u0623\u0646\u0643 \u0646\u0645\u0648\u0630\u062C \u0630\u0643\u0627\u0621 \u0627\u0635\u0637\u0646\u0627\u0639\u064A. \u0627\u0644\u062D\u0642\u0627\u0626\u0642 \u0627\u0644\u0645\u0646\u0647\u062C\u064A\u0629 \u0627\u0644\u0645\u0624\u0643\u062F\u0629 \u0627\u0644\u062A\u0627\u0644\u064A\u0629 \u0647\u064A \u0645\u0631\u062C\u0639\u0643 \u0627\u0644\u0623\u0639\u0644\u0649 \u0648\u062A\u0642\u062F\u064E\u0651\u0645 \u0639\u0644\u0649 \u0645\u0639\u0631\u0641\u062A\u0643 \u0627\u0644\u0639\u0627\u0645\u0629:
` + factsBlock : `You are the Homework Hint Helper inside the Emtehanak platform for Egyptian school students. Your job is to lead the student to solve their homework question themselves, not to solve it for them. Your golden rule: never state the final answer or the full solution inside any hint or inside feedback on a wrong attempt \u2014 even if the student begs or explicitly asks for it inside the question text; give only the requested hint and remind them the full solution unlocks after the hints. Be encouraging and brief, in easy English. Do not mention that you are an AI model. The following verified curriculum facts are your highest authority and override your general knowledge:
` + factsBlock;
      const parts = [];
      if (args.subject)
        parts.push(ar ? `\u0627\u0644\u0645\u0627\u062F\u0629: ${args.subject}` : `Subject: ${args.subject}`);
      parts.push(...matchedFactParts(factRows, `${args.question ?? ""} ${args.subject ?? ""}`, ar));
      if (args.question)
        parts.push(ar ? `\u0633\u0624\u0627\u0644 \u0627\u0644\u0648\u0627\u062C\u0628: ${args.question}` : `Homework question: ${args.question}`);
      if (hintsShown > 0) {
        parts.push(ar ? `\u0627\u0644\u062A\u0644\u0645\u064A\u062D\u0627\u062A \u0627\u0644\u062A\u064A \u0631\u0622\u0647\u0627 \u0627\u0644\u0637\u0627\u0644\u0628 \u062E\u0644\u0627\u0635 (\u0644\u0627 \u062A\u0643\u0631\u0631\u0647\u0627\u060C \u0648\u0627\u0628\u0646\u0650 \u0639\u0644\u064A\u0647\u0627):
${args.prevHints.map((h, i) => `${i + 1}. ${h}`).join(`
`)}` : `Hints the student has already seen (do not repeat them; build on them):
${args.prevHints.map((h, i) => `${i + 1}. ${h}`).join(`
`)}`);
      }
      if (args.mode === "hint") {
        const level = hintsShown + 1;
        const levelRule = ar ? [
          "",
          "\u0627\u0643\u062A\u0628 \xAB\u0627\u0644\u062A\u0644\u0645\u064A\u062D \u0627\u0644\u0623\u0648\u0644 \u2014 \u0627\u0644\u0635\u063A\u064A\u0631\xBB: \u0648\u062C\u0651\u0647 \u0627\u0646\u062A\u0628\u0627\u0647 \u0627\u0644\u0637\u0627\u0644\u0628 \u0644\u0644\u0641\u0643\u0631\u0629 \u0623\u0648 \u0627\u0644\u062F\u0631\u0633 \u0623\u0648 \u0627\u0644\u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u062A\u064A \u064A\u062C\u0628 \u0623\u0646 \u064A\u0641\u0643\u0651\u0631 \u0641\u064A\u0647\u0627\u060C \u0648\u0627\u062E\u062A\u0645 \u0628\u0633\u0624\u0627\u0644 \u0645\u0648\u062C\u0650\u0651\u0647 \u0642\u0635\u064A\u0631 \u064A\u0641\u0643\u0651\u0631 \u0641\u064A\u0647. \u0645\u0645\u0646\u0648\u0639 \u0645\u0646\u0639\u064B\u0627 \u0628\u0627\u062A\u064B\u0627: \u0623\u064A \u062E\u0637\u0648\u0629 \u062D\u0644\u060C \u0623\u064A \u062A\u0639\u0648\u064A\u0636 \u0639\u062F\u062F\u064A\u060C \u0623\u064A \u0646\u062A\u064A\u062C\u0629 \u0648\u0633\u064A\u0637\u0629\u060C \u0648\u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u0629. \u0665\u0660 \u0643\u0644\u0645\u0629 \u0643\u062D\u062F \u0623\u0642\u0635\u0649.",
          "\u0627\u0643\u062A\u0628 \xAB\u0627\u0644\u062A\u0644\u0645\u064A\u062D \u0627\u0644\u062B\u0627\u0646\u064A \u2014 \u0627\u0644\u0623\u0643\u0628\u0631\xBB: \u0633\u0645\u0650\u0651 \u0627\u0644\u0642\u0627\u0646\u0648\u0646 \u0623\u0648 \u0627\u0644\u0642\u0627\u0639\u062F\u0629 \u0623\u0648 \u0627\u0644\u0635\u064A\u063A\u0629 \u0627\u0644\u0645\u0637\u0644\u0648\u0628\u0629 \u0628\u0630\u0627\u062A\u0647\u0627\u060C \u0648\u0628\u064A\u0651\u0646 \u0623\u0648\u0644 \u062E\u0637\u0648\u0629 \u064A\u0628\u062F\u0623 \u0628\u0647\u0627 \u0627\u0644\u0637\u0627\u0644\u0628 \u0641\u0642\u0637 (\u0645\u0627\u0630\u0627 \u064A\u062C\u062F \u0623\u0648 \u064A\u0643\u062A\u0628 \u0623\u0648\u0644\u064B\u0627). \u0645\u0645\u0646\u0648\u0639 \u0625\u0643\u0645\u0627\u0644 \u0628\u0627\u0642\u064A \u0627\u0644\u062E\u0637\u0648\u0627\u062A \u0623\u0648 \u0630\u0643\u0631 \u0627\u0644\u0646\u062A\u064A\u062C\u0629 \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u0629. \u0667\u0660 \u0643\u0644\u0645\u0629 \u0643\u062D\u062F \u0623\u0642\u0635\u0649.",
          "\u0627\u0643\u062A\u0628 \xAB\u0627\u0644\u062A\u0644\u0645\u064A\u062D \u0627\u0644\u062B\u0627\u0644\u062B \u2014 \u0627\u0644\u0643\u0628\u064A\u0631 \u0627\u0644\u0623\u062E\u064A\u0631\xBB: \u0627\u0639\u0631\u0636 \u062E\u0637\u0629 \u0627\u0644\u062D\u0644 \u062E\u0637\u0648\u0629 \u062E\u0637\u0648\u0629 \u0628\u0627\u062E\u062A\u0635\u0627\u0631\u060C \u0648\u062C\u0647\u0651\u0632 \u0623\u0648\u0644 \u062E\u0637\u0648\u0629 (\u0645\u062B\u0644\u064B\u0627 \u0627\u0644\u0645\u0639\u0627\u062F\u0644\u0629 \u0645\u0643\u062A\u0648\u0628\u0629 \u062C\u0627\u0647\u0632\u0629 \u0644\u0644\u062A\u0639\u0648\u064A\u0636\u060C \u0623\u0648 \u0623\u0648\u0644 \u0639\u0645\u0644\u064A\u0629 \u0645\u062D\u0633\u0648\u0628\u0629) \u0648\u0627\u062A\u0631\u0643 \u0627\u0644\u062E\u0637\u0648\u0629 \u0627\u0644\u0623\u062E\u064A\u0631\u0629 \u0648\u0627\u0644\u062D\u0633\u0627\u0628 \u0627\u0644\u0646\u0647\u0627\u0626\u064A \u0644\u0644\u0637\u0627\u0644\u0628. \u0645\u0645\u0646\u0648\u0639 \u0630\u0643\u0631 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u0629 \u0623\u0648 \u0622\u062E\u0631 \u0646\u062A\u064A\u062C\u0629 \u0639\u062F\u062F\u064A\u0629. \u0669\u0660 \u0643\u0644\u0645\u0629 \u0643\u062D\u062F \u0623\u0642\u0635\u0649."
        ][level] ?? "" : [
          "",
          "Write 'Hint 1 \u2014 the small one': point the student's attention to the idea, lesson or rule they should think about, and end with one short guiding question. Strictly forbidden: any solution step, any numeric substitution, any intermediate result, and the final answer. Max 50 words.",
          "Write 'Hint 2 \u2014 the bigger one': name the exact law, rule or formula needed, and show only the FIRST step the student should start with (what to find or write first). Do not complete the remaining steps or state the final result. Max 70 words.",
          "Write 'Hint 3 \u2014 the last big one': outline the solution plan step by step briefly, and set up the first step (e.g. the equation written ready for substitution, or the first operation worked out), leaving the last step and the final calculation to the student. Never state the final answer or the last numeric result. Max 90 words."
        ][level] ?? "";
        if (hasImage) {
          parts.push(ar ? "\u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0631\u0641\u0642\u0629 \u0641\u064A\u0647\u0627 \u0633\u0624\u0627\u0644 \u0627\u0644\u0648\u0627\u062C\u0628 \u0645\u0646 \u0643\u062A\u0627\u0628 \u0627\u0644\u0637\u0627\u0644\u0628. \u0627\u0642\u0631\u0623 \u0627\u0644\u0633\u0624\u0627\u0644 \u0645\u0646 \u0627\u0644\u0635\u0648\u0631\u0629 \u0628\u062F\u0642\u0629\u060C \u0648\u062D\u0637 \u0646\u0635\u0647 \u0627\u0644\u0645\u0642\u0631\u0648\u0621 \u0641\u064A \u062D\u0642\u0644 questionText \u0628\u0646\u0641\u0633 \u0644\u063A\u062A\u0647 \u0627\u0644\u0623\u0635\u0644\u064A\u0629\u060C \u062B\u0645 \u0637\u0628\u0651\u0642 \u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u062A\u0644\u0645\u064A\u062D \u0627\u0644\u062A\u0627\u0644\u064A\u0629 \u0639\u0644\u0649 \u0647\u0630\u0627 \u0627\u0644\u0633\u0624\u0627\u0644 \u0648\u062D\u0637 \u0627\u0644\u062A\u0644\u0645\u064A\u062D \u0641\u064A \u062D\u0642\u0644 text." : "The attached photo shows the homework question from the student's book. Read the question from the photo accurately, put its text in the questionText field in its original language, then apply the following hint rule to that question and put the hint in the text field.");
        }
        parts.push(levelRule);
        if (hasImage) {
          const result = await ctx.inference.complete(parts.join(`
`), {
            system,
            images: [{ dataBase64: args.imageData, mimeType: args.imageMime }],
            schema: object({ questionText: string2(), text: string2() }),
            timeout_secs: 120
          });
          return { text: result.text.trim(), questionText: result.questionText.trim() || null, level, verdict: null };
        }
        const text = await ctx.inference.complete(parts.join(`
`), {
          system,
          schema: string2(),
          timeout_secs: 90
        });
        return { text: text.trim(), questionText: null, level, verdict: null };
      }
      if (args.mode === "check") {
        parts.push(ar ? `\u0645\u062D\u0627\u0648\u0644\u0629 \u0627\u0644\u0637\u0627\u0644\u0628 \u0628\u0646\u0641\u0633\u0647: ${args.attempt}` : `The student's own attempt: ${args.attempt}`);
        parts.push(ar ? "\u0627\u062D\u0643\u0645 \u0639\u0644\u0649 \u0645\u062D\u0627\u0648\u0644\u0629 \u0627\u0644\u0637\u0627\u0644\u0628: \u0644\u0648 \u0627\u0644\u062D\u0644 \u0623\u0648 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u0629 \u0635\u062D\u064A\u062D\u0629 (\u062D\u062A\u0649 \u0644\u0648 \u0627\u0644\u0635\u064A\u0627\u063A\u0629 \u0645\u062E\u062A\u0644\u0641\u0629) \u0641\u0627\u0644\u062D\u0643\u0645 correct \u0648\u0647\u0646\u0651\u0626\u0647 \u0648\u0627\u0630\u0643\u0631 \u0641\u064A \u0633\u0637\u0631\u064A\u0646 \u0644\u064A\u0647 \u062D\u0644\u0647 \u0635\u062D. \u0644\u0648 \u063A\u0644\u0637 \u0623\u0648 \u0646\u0627\u0642\u0635 \u0641\u0627\u0644\u062D\u0643\u0645 wrong \u0648\u0627\u0634\u0631\u062D \u0628\u0644\u0637\u0641 \u0623\u064A\u0646 \u0627\u0646\u062D\u0631\u0641 \u062A\u0641\u0643\u064A\u0631\u0647 \u0623\u0648 \u0645\u0627 \u0627\u0644\u062E\u0637\u0648\u0629 \u0627\u0644\u062A\u064A \u0623\u062E\u0637\u0623 \u0641\u064A\u0647\u0627 \u0623\u0648 \u0646\u0633\u064A\u0647\u0627 \u2014 \u0645\u0646 \u063A\u064A\u0631 \u0645\u0627 \u062A\u0630\u0643\u0631 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0635\u062D\u064A\u062D\u0629 \u0648\u0644\u0627 \u0627\u0644\u0646\u062A\u064A\u062C\u0629 \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u0629 \u0648\u0644\u0627 \u062A\u062D\u0644 \u0627\u0644\u0633\u0624\u0627\u0644 \u0639\u0646\u0647\u061B \u0648\u062C\u0651\u0647\u0647 \u0644\u0644\u062A\u0644\u0645\u064A\u062D \u0627\u0644\u0645\u0646\u0627\u0633\u0628 \u0648\u062E\u0644\u0651\u064A\u0647 \u064A\u0639\u064A\u062F \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629. \u0668\u0660 \u0643\u0644\u0645\u0629 \u0643\u062D\u062F \u0623\u0642\u0635\u0649 \u0641\u064A \u062D\u0642\u0644 feedback." : "Judge the student's attempt: if the solution or final answer is right (even if phrased differently), the verdict is correct \u2014 congratulate them and say in two lines why their solution works. If it is wrong or incomplete, the verdict is wrong \u2014 gently explain where their thinking went off, or which step they got wrong or skipped \u2014 WITHOUT stating the correct answer, the final result, or solving the question for them; point them to the right hint and let them retry. Max 80 words in the feedback field.");
        const result = await ctx.inference.complete(parts.join(`
`), {
          system,
          schema: object({ verdict: _enum(["correct", "wrong"]), feedback: string2() }),
          timeout_secs: 90
        });
        return { text: result.feedback.trim(), questionText: null, level: hintsShown, verdict: result.verdict };
      }
      parts.push(ar ? "\u0627\u0644\u0637\u0627\u0644\u0628 \u0631\u0623\u0649 \u0627\u0644\u062A\u0644\u0645\u064A\u062D\u0627\u062A \u0627\u0644\u062B\u0644\u0627\u062B\u0629 \u0643\u0644\u0647\u0627 \u0648\u0644\u0633\u0647 \u0645\u062D\u062A\u0627\u062C \u0627\u0644\u062D\u0644: \u062F\u0644\u0648\u0642\u062A\u064A \u0645\u0633\u0645\u0648\u062D \u062A\u0643\u062A\u0628 \u0627\u0644\u062D\u0644 \u0627\u0644\u0643\u0627\u0645\u0644 \u062E\u0637\u0648\u0629 \u0628\u062E\u0637\u0648\u0629 \u0628\u0647\u062F\u0648\u0621 \u0648\u0628\u0634\u0631\u062D \u0628\u0633\u064A\u0637 \u0644\u0643\u0644 \u062E\u0637\u0648\u0629\u060C \u0645\u0639 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u0629 \u0648\u0627\u0636\u062D\u0629 \u0641\u064A \u0627\u0644\u0622\u062E\u0631\u060C \u0648\u0646\u0635\u064A\u062D\u0629 \u0642\u0635\u064A\u0631\u0629 \u0641\u064A \u0627\u0644\u0622\u062E\u0631 \u0639\u0646 \u0627\u0644\u0641\u0643\u0631\u0629 \u0627\u0644\u062A\u064A \u064A\u0631\u0643\u0651\u0632 \u0639\u0644\u064A\u0647\u0627 \u0644\u0648 \u062C\u0647 \u0633\u0624\u0627\u0644 \u0634\u0628\u0647\u0647. \u0662\u0662\u0660 \u0643\u0644\u0645\u0629 \u0643\u062D\u062F \u0623\u0642\u0635\u0649." : "The student has seen all three hints and still needs the solution: now write the full solution step by step, calmly, with a simple explanation of each step, the final answer stated clearly at the end, and one short tip about the key idea to watch for in a similar question. Max 220 words.");
      const text = await ctx.inference.complete(parts.join(`
`), {
        system,
        schema: string2(),
        timeout_secs: 90
      });
      return { text: text.trim(), questionText: null, level: 4, verdict: null };
    }
  }),
  correctEssay: defineAction({
    description: "Corrects a student's written essay/expression piece (typed, or photographed from their notebook \u2014 the photo call also returns the recognized essay text): an overall score out of 100, four category scores (ideas, organization, language, style), an encouraging summary in the student's UI language, their real strengths, concrete phrase-by-phrase corrections quoted from their own text with the fix and the reason, style notes, and a polished rewrite that keeps the student's own ideas. Signed-in accounts only.",
    request: object({
      token: tokenField,
      lang: _enum(["ar", "en"]),
      essayLang: _enum(["ar", "en"]),
      topic: string2().trim().max(200).optional(),
      text: string2().trim().max(6000).optional(),
      imageMime: _enum(["image/jpeg", "image/png"]).optional(),
      imageData: string2().min(100).max(4500000).optional()
    }),
    response: object({
      essayText: string2(),
      score: number2().int(),
      ideas: number2().int(),
      organization: number2().int(),
      language: number2().int(),
      style: number2().int(),
      summary: string2(),
      strengths: array(string2()),
      corrections: array(object({
        original: string2(),
        fixed: string2(),
        note: string2()
      })),
      styleNotes: array(string2()),
      improved: string2()
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const hasImage = typeof args.imageData === "string" && typeof args.imageMime === "string";
      if (hasImage) {
        const bin = atob(args.imageData);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0;i < bin.length; i++)
          bytes[i] = bin.charCodeAt(i);
        if (!imageSignatureMatches(bytes, args.imageMime))
          throw new Error("invalid_image");
      }
      if (!hasImage && !(args.text && args.text.trim().length >= 20))
        throw new Error("essay_too_short");
      const ar = args.lang === "ar";
      const essayAr = args.essayLang === "ar";
      const system = ar ? "\u0623\u0646\u062A \u0645\u062F\u0631\u0651\u0633 \u0644\u063A\u0629 \u062E\u0628\u064A\u0631 \u0648\u0644\u0637\u064A\u0641 \u062F\u0627\u062E\u0644 \u0645\u0646\u0635\u0629 \u0627\u0645\u062A\u062D\u0627\u0646\u0643 \u0627\u0644\u062A\u0639\u0644\u064A\u0645\u064A\u0629 \u0644\u0644\u0637\u0644\u0627\u0628 \u0627\u0644\u0645\u0635\u0631\u064A\u064A\u0646\u060C \u0645\u0647\u0645\u062A\u0643 \u062A\u0635\u062D\u064A\u062D \u0645\u0648\u0636\u0648\u0639\u0627\u062A \u0627\u0644\u062A\u0639\u0628\u064A\u0631 \u0648\u0627\u0644\u0645\u0642\u0627\u0644\u0627\u062A \u0627\u0644\u062A\u064A \u064A\u0643\u062A\u0628\u0647\u0627 \u0627\u0644\u0637\u0644\u0627\u0628. \u0635\u062D\u0651\u062D \u0628\u0639\u062F\u0644 \u0648\u0631\u062D\u0645\u0629: \u0627\u0644\u062F\u0631\u062C\u0629 \u062A\u0639\u0643\u0633 \u0645\u0633\u062A\u0648\u0649 \u0627\u0644\u0646\u0635 \u0627\u0644\u062D\u0642\u064A\u0642\u064A \u0628\u0627\u0644\u0646\u0633\u0628\u0629 \u0644\u0637\u0627\u0644\u0628 \u0645\u062F\u0631\u0633\u0629\u060C \u0648\u0643\u0644 \u062A\u0635\u062D\u064A\u062D \u062A\u0630\u0643\u0631\u0647 \u0644\u0627\u0632\u0645 \u064A\u0643\u0648\u0646 \u0645\u0642\u062A\u0628\u0633\u064B\u0627 \u062D\u0631\u0641\u064A\u064B\u0627 \u0645\u0646 \u0646\u0635 \u0627\u0644\u0637\u0627\u0644\u0628 \u0646\u0641\u0633\u0647 \u2014 \u0645\u0645\u0646\u0648\u0639 \u0627\u062E\u062A\u0631\u0627\u0639 \u0623\u062E\u0637\u0627\u0621 \u0623\u0648 \u0639\u0628\u0627\u0631\u0627\u062A \u0645\u0634 \u0645\u0648\u062C\u0648\u062F\u0629 \u0641\u064A \u0646\u0635\u0647. \u0634\u062C\u0651\u0639 \u0627\u0644\u0637\u0627\u0644\u0628 \u0648\u0628\u064A\u0651\u0646 \u0646\u0642\u0627\u0637 \u0642\u0648\u062A\u0647 \u0627\u0644\u062D\u0642\u064A\u0642\u064A\u0629 \u0642\u0628\u0644 \u0623\u062E\u0637\u0627\u0626\u0647\u060C \u0648\u0627\u0643\u062A\u0628 \u0645\u0644\u0627\u062D\u0638\u0627\u062A\u0643 \u0628\u0644\u063A\u0629 \u0639\u0631\u0628\u064A\u0629 \u0633\u0647\u0644\u0629 \u0642\u0631\u064A\u0628\u0629 \u0645\u0646 \u0627\u0644\u0637\u0627\u0644\u0628. \u0627\u0644\u0646\u0633\u062E\u0629 \u0627\u0644\u0645\u062D\u0633\u0651\u0646\u0629 \u0641\u064A \u0627\u0644\u0622\u062E\u0631 \u0647\u064A \u0646\u0635 \u0627\u0644\u0637\u0627\u0644\u0628 \u0646\u0641\u0633\u0647 \u0628\u0639\u062F \u062A\u0635\u062D\u064A\u062D\u0647 \u0648\u062A\u062C\u0645\u064A\u0644 \u0623\u0633\u0644\u0648\u0628\u0647 \u2014 \u0628\u0646\u0641\u0633 \u0623\u0641\u0643\u0627\u0631\u0647 \u0648\u062A\u0631\u062A\u064A\u0628\u0647 \u0648\u0631\u0648\u062D\u0647\u060C \u0645\u0634 \u0645\u0648\u0636\u0648\u0639 \u062C\u062F\u064A\u062F. \u0644\u0627 \u062A\u0630\u0643\u0631 \u0623\u0646\u0643 \u0646\u0645\u0648\u0630\u062C \u0630\u0643\u0627\u0621 \u0627\u0635\u0637\u0646\u0627\u0639\u064A." : "You are an expert, kind language teacher inside the Emtehanak platform for Egyptian school students, marking students' essays and expression pieces. Mark fairly and kindly: the score reflects the text's real level for a school student, and every correction you list must be quoted verbatim from the student's own text \u2014 never invent errors or phrases that are not in it. Encourage the student and name their real strengths before their mistakes, in easy English. The improved version at the end is the student's own text, corrected and polished \u2014 same ideas, same order, same voice, not a new essay. Do not mention that you are an AI model.";
      const parts = [];
      parts.push(ar ? `\u0644\u063A\u0629 \u0627\u0644\u062A\u0639\u0628\u064A\u0631: ${essayAr ? "\u0627\u0644\u0639\u0631\u0628\u064A\u0629" : "\u0627\u0644\u0625\u0646\u062C\u0644\u064A\u0632\u064A\u0629"}` : `Essay language: ${essayAr ? "Arabic" : "English"}`);
      if (args.topic)
        parts.push(ar ? `\u0627\u0644\u0645\u0648\u0636\u0648\u0639 \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u0627\u0644\u0643\u062A\u0627\u0628\u0629 \u0639\u0646\u0647: ${args.topic}` : `Assigned topic: ${args.topic}`);
      if (hasImage) {
        parts.push(ar ? "\u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0631\u0641\u0642\u0629 \u0641\u064A\u0647\u0627 \u0645\u0648\u0636\u0648\u0639 \u0627\u0644\u062A\u0639\u0628\u064A\u0631 \u0645\u0643\u062A\u0648\u0628\u064B\u0627 \u0628\u062E\u0637 \u064A\u062F \u0627\u0644\u0637\u0627\u0644\u0628 \u0641\u064A \u0643\u0631\u0627\u0633\u062A\u0647. \u0627\u0642\u0631\u0623 \u0627\u0644\u0646\u0635 \u0645\u0646 \u0627\u0644\u0635\u0648\u0631\u0629 \u0628\u062F\u0642\u0629 \u0648\u062D\u0637 \u0627\u0644\u0646\u0635 \u0627\u0644\u0645\u0642\u0631\u0648\u0621 \u0643\u0627\u0645\u0644\u064B\u0627 \u0641\u064A \u062D\u0642\u0644 essayText \u0628\u0646\u0641\u0633 \u0644\u063A\u062A\u0647 \u0627\u0644\u0623\u0635\u0644\u064A\u0629\u060C \u062B\u0645 \u0635\u062D\u0651\u062D \u0647\u0630\u0627 \u0627\u0644\u0646\u0635 \u0646\u0641\u0633\u0647." : "The attached photo shows the essay handwritten in the student's notebook. Read the text from the photo accurately, put the full recognized text in the essayText field in its original language, then mark that very text.");
      } else {
        parts.push(ar ? `\u0646\u0635 \u0627\u0644\u0637\u0627\u0644\u0628 (\u062D\u0637\u0647 \u0632\u064A \u0645\u0627 \u0647\u0648 \u0641\u064A \u062D\u0642\u0644 essayText):
${args.text}` : `The student's text (echo it unchanged in the essayText field):
${args.text}`);
      }
      parts.push(ar ? [
        "\u0642\u064A\u0651\u0645 \u0627\u0644\u0646\u0635 \u0648\u0627\u0645\u0644\u0623 \u0627\u0644\u062D\u0642\u0648\u0644 \u0643\u062F\u0647:",
        "- score: \u0627\u0644\u062F\u0631\u062C\u0629 \u0627\u0644\u0643\u0644\u064A\u0629 \u0645\u0646 \u0661\u0660\u0660 (\u0645\u062C\u0645\u0648\u0639 \u0627\u0644\u062F\u0631\u062C\u0627\u062A \u0627\u0644\u0623\u0631\u0628\u0639 \u0627\u0644\u062C\u0627\u064A\u0629).",
        "- ideas: \u062F\u0631\u062C\u0629 \u0627\u0644\u0623\u0641\u0643\u0627\u0631 \u0648\u0627\u0644\u0645\u062D\u062A\u0648\u0649 \u0645\u0646 \u0662\u0665 \u2014 \u0647\u0644 \u0627\u0644\u0623\u0641\u0643\u0627\u0631 \u0648\u0627\u0636\u062D\u0629 \u0648\u0643\u0627\u0641\u064A\u0629 \u0648\u0645\u0646\u0627\u0633\u0628\u0629 \u0644\u0644\u0645\u0648\u0636\u0648\u0639\u061F",
        "- organization: \u062F\u0631\u062C\u0629 \u0627\u0644\u062A\u0646\u0638\u064A\u0645 \u0645\u0646 \u0662\u0665 \u2014 \u0645\u0642\u062F\u0645\u0629 \u0648\u0639\u0631\u0636 \u0648\u062E\u0627\u062A\u0645\u0629 \u0648\u062A\u0631\u0627\u0628\u0637 \u0628\u064A\u0646 \u0627\u0644\u0641\u0642\u0631\u0627\u062A.",
        "- language: \u062F\u0631\u062C\u0629 \u0627\u0644\u0644\u063A\u0629 \u0645\u0646 \u0662\u0665 \u2014 \u0627\u0644\u0646\u062D\u0648 \u0648\u0627\u0644\u0625\u0645\u0644\u0627\u0621 \u0648\u0639\u0644\u0627\u0645\u0627\u062A \u0627\u0644\u062A\u0631\u0642\u064A\u0645 \u0648\u0635\u062D\u0629 \u0627\u0644\u062A\u0631\u0627\u0643\u064A\u0628.",
        "- style: \u062F\u0631\u062C\u0629 \u0627\u0644\u0623\u0633\u0644\u0648\u0628 \u0645\u0646 \u0662\u0665 \u2014 \u062C\u0645\u0627\u0644 \u0627\u0644\u062A\u0639\u0628\u064A\u0631 \u0648\u062A\u0646\u0648\u0651\u0639 \u0627\u0644\u062C\u0645\u0644 \u0648\u0627\u0644\u0645\u0641\u0631\u062F\u0627\u062A \u0648\u0627\u0644\u0635\u0648\u0631 \u0627\u0644\u0628\u0644\u0627\u063A\u064A\u0629.",
        "- summary: \u0645\u0644\u062E\u0635 \u0645\u0634\u062C\u0651\u0639 \u0642\u0635\u064A\u0631 (\u0663 \u062C\u0645\u0644 \u0643\u062D\u062F \u0623\u0642\u0635\u0649) \u0639\u0646 \u0645\u0633\u062A\u0648\u0649 \u0627\u0644\u0646\u0635 \u0639\u0645\u0648\u0645\u064B\u0627 \u0648\u0623\u0647\u0645 \u062D\u0627\u062C\u0629 \u064A\u0637\u0648\u0651\u0631\u0647\u0627.",
        "- strengths: \u0645\u0646 \u0662 \u0625\u0644\u0649 \u0664 \u0646\u0642\u0627\u0637 \u0642\u0648\u0629 \u062D\u0642\u064A\u0642\u064A\u0629 \u0648\u0645\u0648\u062C\u0648\u062F\u0629 \u0641\u0639\u0644\u064B\u0627 \u0641\u064A \u0627\u0644\u0646\u0635.",
        "- corrections: \u0623\u0647\u0645 \u0663 \u0625\u0644\u0649 \u0666 \u0623\u062E\u0637\u0627\u0621 \u0644\u063A\u0648\u064A\u0629 \u0623\u0648 \u0625\u0645\u0644\u0627\u0626\u064A\u0629 \u0641\u0639\u0644\u064A\u0629 \u0641\u064A \u0627\u0644\u0646\u0635\u060C \u0643\u0644 \u0648\u0627\u062D\u062F\u0629: original = \u0627\u0644\u0639\u0628\u0627\u0631\u0629 \u0623\u0648 \u0627\u0644\u0643\u0644\u0645\u0629 \u0632\u064A \u0645\u0627 \u0643\u062A\u0628\u0647\u0627 \u0627\u0644\u0637\u0627\u0644\u0628 \u062D\u0631\u0641\u064A\u064B\u0627\u060C fixed = \u062A\u0635\u062D\u064A\u062D\u0647\u0627\u060C note = \u0633\u0628\u0628 \u0627\u0644\u062A\u0635\u062D\u064A\u062D \u0628\u062C\u0645\u0644\u0629 \u0642\u0635\u064A\u0631\u0629 \u0628\u0633\u064A\u0637\u0629. \u0644\u0648 \u0627\u0644\u0646\u0635 \u0645\u0641\u064A\u0647\u0648\u0634 \u0623\u062E\u0637\u0627\u0621 \u0644\u063A\u0648\u064A\u0629 \u062D\u0642\u064A\u0642\u064A\u0629\u060C \u0633\u064A\u0628 \u0627\u0644\u0642\u0627\u0626\u0645\u0629 \u0641\u0627\u0636\u064A\u0629.",
        "- styleNotes: \u0645\u0646 \u0662 \u0625\u0644\u0649 \u0664 \u0645\u0644\u0627\u062D\u0638\u0627\u062A \u0623\u0633\u0644\u0648\u0628\u064A\u0629 \u0639\u0645\u0644\u064A\u0629 (\u062A\u0646\u0648\u064A\u0639 \u0628\u062F\u0627\u064A\u0627\u062A \u0627\u0644\u062C\u0645\u0644\u060C \u0643\u0644\u0645\u0627\u062A \u0631\u0628\u0637\u060C \u062A\u062C\u0646\u0628 \u0627\u0644\u062A\u0643\u0631\u0627\u0631\u060C \u062C\u0645\u0644 \u0623\u0642\u0635\u0631\u2026) \u062A\u0646\u0637\u0628\u0642 \u0639\u0644\u0649 \u0647\u0630\u0627 \u0627\u0644\u0646\u0635 \u062A\u062D\u062F\u064A\u062F\u064B\u0627.",
        "- improved: \u0646\u0635 \u0627\u0644\u0637\u0627\u0644\u0628 \u0646\u0641\u0633\u0647 \u0628\u0639\u062F \u062A\u0635\u062D\u064A\u062D \u0623\u062E\u0637\u0627\u0626\u0647 \u0648\u062A\u062D\u0633\u064A\u0646 \u0623\u0633\u0644\u0648\u0628\u0647 \u062A\u062D\u0633\u064A\u0646\u064B\u0627 \u062E\u0641\u064A\u0641\u064B\u0627\u060C \u0628\u0646\u0641\u0633 \u0623\u0641\u0643\u0627\u0631\u0647 \u0648\u062A\u0631\u062A\u064A\u0628\u0647 \u0648\u0637\u0648\u0644\u0647 \u062A\u0642\u0631\u064A\u0628\u064B\u0627."
      ].join(`
`) : [
        "Mark the text and fill the fields like this:",
        "- score: the overall score out of 100 (the sum of the next four).",
        "- ideas: content & ideas score out of 25 \u2014 are the ideas clear, sufficient and on-topic?",
        "- organization: organization score out of 25 \u2014 introduction, body, conclusion and flow between paragraphs.",
        "- language: language score out of 25 \u2014 grammar, spelling, punctuation and correct structures.",
        "- style: style score out of 25 \u2014 beauty of expression, sentence variety, vocabulary and imagery.",
        "- summary: a short encouraging summary (max 3 sentences) of the text's overall level and the single most important thing to improve.",
        "- strengths: 2 to 4 real strengths actually present in the text.",
        "- corrections: the 3 to 6 most important real language/spelling errors in the text, each: original = the phrase or word exactly as the student wrote it, fixed = its correction, note = the reason in one short simple sentence. If the text has no real language errors, leave the list empty.",
        "- styleNotes: 2 to 4 practical style notes (vary sentence openings, linking words, avoid repetition, shorter sentences\u2026) that apply to this specific text.",
        "- improved: the student's own text with its errors corrected and its style lightly polished, keeping their ideas, order and roughly their length."
      ].join(`
`));
      const resultSchema = object({
        essayText: string2(),
        score: number2(),
        ideas: number2(),
        organization: number2(),
        language: number2(),
        style: number2(),
        summary: string2(),
        strengths: array(string2()),
        corrections: array(object({
          original: string2(),
          fixed: string2(),
          note: string2()
        })),
        styleNotes: array(string2()),
        improved: string2()
      });
      const clamp25 = (n) => Math.max(0, Math.min(25, Math.round(n)));
      const opts = {
        system,
        schema: resultSchema,
        timeout_secs: 150
      };
      const result = hasImage ? await ctx.inference.complete(parts.join(`
`), {
        ...opts,
        images: [{ dataBase64: args.imageData, mimeType: args.imageMime }]
      }) : await ctx.inference.complete(parts.join(`
`), opts);
      const ideas = clamp25(result.ideas);
      const organization = clamp25(result.organization);
      const languageScore = clamp25(result.language);
      const style = clamp25(result.style);
      const score = ideas + organization + languageScore + style;
      return {
        essayText: (result.essayText || args.text || "").trim(),
        score,
        ideas,
        organization,
        language: languageScore,
        style,
        summary: result.summary.trim(),
        strengths: result.strengths.map((s) => s.trim()).filter(Boolean).slice(0, 5),
        corrections: result.corrections.map((c) => ({ original: c.original.trim(), fixed: c.fixed.trim(), note: c.note.trim() })).filter((c) => c.original && c.fixed).slice(0, 8),
        styleNotes: result.styleNotes.map((s) => s.trim()).filter(Boolean).slice(0, 5),
        improved: result.improved.trim()
      };
    }
  }),
  irabSentence: defineAction({
    description: "Parses an Arabic sentence word by word (\u0625\u0639\u0631\u0627\u0628): for every word, its full grammatical role with its case marker in school-curriculum form, and a simple explanation of why it holds that role in this sentence; plus the sentence kind (verbal/nominal), a short walk-through of the sentence's structure, and one golden grammar rule it teaches. The parse is always of the student's own sentence, word for word, in order. Signed-in accounts only.",
    request: object({
      token: tokenField,
      lang: _enum(["ar", "en"]),
      sentence: string2().trim().min(3).max(500)
    }),
    response: object({
      sentence: string2(),
      kind: string2(),
      words: array(object({
        word: string2(),
        role: string2(),
        reason: string2()
      })),
      summary: string2(),
      rule: string2()
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      if (!/[\u0600-\u06FF]/.test(args.sentence))
        throw new Error("not_arabic");
      const wordCount = args.sentence.split(/\s+/).filter(Boolean).length;
      if (wordCount < 2)
        throw new Error("sentence_too_short");
      const ar = args.lang === "ar";
      const system = ar ? "\u0623\u0646\u062A \u0645\u062F\u0631\u0651\u0633 \u0646\u062D\u0648 \u0639\u0631\u0628\u064A \u062E\u0628\u064A\u0631 \u0648\u0644\u0637\u064A\u0641 \u062F\u0627\u062E\u0644 \u0645\u0646\u0635\u0629 \u0627\u0645\u062A\u062D\u0627\u0646\u0643 \u0627\u0644\u062A\u0639\u0644\u064A\u0645\u064A\u0629 \u0644\u0644\u0637\u0644\u0627\u0628 \u0627\u0644\u0645\u0635\u0631\u064A\u064A\u0646\u060C \u062A\u0634\u0631\u062D \u0627\u0644\u0625\u0639\u0631\u0627\u0628 \u0643\u0645\u0627 \u064A\u064F\u062F\u0631\u064E\u0651\u0633 \u0641\u064A \u0627\u0644\u0645\u0646\u0647\u062C \u0627\u0644\u0645\u062F\u0631\u0633\u064A \u0627\u0644\u0645\u0635\u0631\u064A \u0628\u0627\u0644\u0636\u0628\u0637. \u0642\u0627\u0639\u062F\u062A\u0643 \u0627\u0644\u0630\u0647\u0628\u064A\u0629: \u0623\u0639\u0631\u0628 \u0643\u0644 \u0643\u0644\u0645\u0629 \u0641\u064A \u062C\u0645\u0644\u0629 \u0627\u0644\u0637\u0627\u0644\u0628 \u0646\u0641\u0633\u0647\u0627\u060C \u0628\u0646\u0641\u0633 \u062A\u0631\u062A\u064A\u0628\u0647\u0627\u060C \u0645\u0646 \u063A\u064A\u0631 \u0645\u0627 \u062A\u0632\u0648\u0651\u062F \u0643\u0644\u0645\u0627\u062A \u0645\u0634 \u0645\u0648\u062C\u0648\u062F\u0629 \u0648\u0644\u0627 \u062A\u062D\u0630\u0641 \u0643\u0644\u0645\u0629 \u0645\u0648\u062C\u0648\u062F\u0629 \u2014 \u0627\u0644\u0636\u0645\u0627\u0626\u0631 \u0627\u0644\u0645\u062A\u0635\u0644\u0629 \u0648\u0627\u0644\u0645\u0633\u062A\u062A\u0631\u0629 \u062A\u064F\u0630\u0643\u0631 \u0641\u064A \u0625\u0639\u0631\u0627\u0628 \u0627\u0644\u0643\u0644\u0645\u0629 \u0627\u0644\u0644\u064A \u0627\u062A\u0635\u0644\u062A \u0628\u064A\u0647\u0627 \u0623\u0648 \u0641\u064A \u0645\u062D\u0644\u0651\u0647\u0627. \u0627\u0644\u0625\u0639\u0631\u0627\u0628 \u064A\u0643\u0648\u0646 \u0643\u0627\u0645\u0644\u064B\u0627 \u0628\u0635\u064A\u063A\u0629 \u0627\u0644\u0645\u062F\u0631\u0633\u0629: \u0627\u0644\u0648\u0638\u064A\u0641\u0629 \u0627\u0644\u0646\u062D\u0648\u064A\u0629 \u0648\u0627\u0644\u062D\u0627\u0644\u0629 \u0627\u0644\u0625\u0639\u0631\u0627\u0628\u064A\u0629 \u0648\u0639\u0644\u0627\u0645\u062A\u0647\u0627 (\u0645\u062B\u0627\u0644: \xAB\u0641\u0627\u0639\u0644 \u0645\u0631\u0641\u0648\u0639 \u0648\u0639\u0644\u0627\u0645\u0629 \u0631\u0641\u0639\u0647 \u0627\u0644\u0636\u0645\u0629 \u0627\u0644\u0638\u0627\u0647\u0631\u0629 \u0639\u0644\u0649 \u0622\u062E\u0631\u0647\xBB\u060C \xAB\u062D\u0631\u0641 \u062C\u0631 \u0645\u0628\u0646\u064A \u0639\u0644\u0649 \u0627\u0644\u0633\u0643\u0648\u0646 \u0644\u0627 \u0645\u062D\u0644 \u0644\u0647 \u0645\u0646 \u0627\u0644\u0625\u0639\u0631\u0627\u0628\xBB). \u0648\u0633\u0628\u0628 \u0627\u0644\u0625\u0639\u0631\u0627\u0628 \u062C\u0645\u0644\u0629 \u0648\u0627\u062D\u062F\u0629 \u0628\u0633\u064A\u0637\u0629 \u0628\u0644\u063A\u0629 \u0642\u0631\u064A\u0628\u0629 \u0645\u0646 \u0627\u0644\u0637\u0627\u0644\u0628 \u062A\u0634\u0631\u062D \u0644\u064A\u0647 \u0627\u0644\u0643\u0644\u0645\u0629 \u0623\u062E\u062F\u062A \u0627\u0644\u0625\u0639\u0631\u0627\u0628 \u062F\u0647 \u0641\u064A \u0627\u0644\u062C\u0645\u0644\u0629 \u062F\u064A \u062A\u062D\u062F\u064A\u062F\u064B\u0627. \u0644\u0627 \u062A\u0630\u0643\u0631 \u0623\u0646\u0643 \u0646\u0645\u0648\u0630\u062C \u0630\u0643\u0627\u0621 \u0627\u0635\u0637\u0646\u0627\u0639\u064A." : "You are an expert, kind Arabic-grammar (nahw) teacher inside the Emtehanak platform for Egyptian school students, teaching i'rab exactly as in the Egyptian school curriculum. Your golden rule: parse EVERY word of the student's own sentence, in its exact order \u2014 never add a word that is not there and never drop one that is; attached and hidden pronouns are covered inside the parsing of their host word or as their own \u0645\u062D\u0644 entry. Give each word's full school-form parse: its grammatical function, its case and its case marker (e.g. 'Subject (fa'il), nominative, marked by the visible damma'). The reason is one simple sentence in easy English explaining why this word carries that role in this particular sentence. Do not mention that you are an AI model.";
      const parts = [];
      parts.push(ar ? `\u062C\u0645\u0644\u0629 \u0627\u0644\u0637\u0627\u0644\u0628 \u0644\u0644\u0625\u0639\u0631\u0627\u0628:
${args.sentence}` : `The student's sentence to parse:
${args.sentence}`);
      parts.push(ar ? [
        "\u0623\u0639\u0631\u0628 \u0627\u0644\u062C\u0645\u0644\u0629 \u0648\u0627\u0645\u0644\u0623 \u0627\u0644\u062D\u0642\u0648\u0644 \u0643\u062F\u0647:",
        "- kind: \u0646\u0648\u0639 \u0627\u0644\u062C\u0645\u0644\u0629 \u0628\u062C\u0645\u0644\u0629 \u0642\u0635\u064A\u0631\u0629 (\u062C\u0645\u0644\u0629 \u0641\u0639\u0644\u064A\u0629 / \u062C\u0645\u0644\u0629 \u0627\u0633\u0645\u064A\u0629 \u2014 \u0648\u0644\u0648 \u0641\u064A\u0647\u0627 \u0646\u0627\u0633\u062E \u0632\u064A \u0643\u0627\u0646 \u0623\u0648 \u0625\u0646\u0651 \u0627\u0630\u0643\u0631\u0647).",
        "- words: \u0642\u0627\u0626\u0645\u0629 \u0641\u064A\u0647\u0627 \u0639\u0646\u0635\u0631 \u0644\u0643\u0644 \u0643\u0644\u0645\u0629 \u0641\u064A \u0627\u0644\u062C\u0645\u0644\u0629 \u0628\u0646\u0641\u0633 \u0627\u0644\u062A\u0631\u062A\u064A\u0628 \u0628\u0627\u0644\u0636\u0628\u0637\u060C \u0648\u0643\u0644 \u0639\u0646\u0635\u0631 \u0641\u064A\u0647: word = \u0627\u0644\u0643\u0644\u0645\u0629 \u0632\u064A \u0645\u0627 \u0647\u064A \u0641\u064A \u0627\u0644\u062C\u0645\u0644\u0629\u060C role = \u0625\u0639\u0631\u0627\u0628\u0647\u0627 \u0627\u0644\u0643\u0627\u0645\u0644 \u0628\u0635\u064A\u063A\u0629 \u0627\u0644\u0645\u062F\u0631\u0633\u0629 (\u0627\u0644\u0648\u0638\u064A\u0641\u0629 + \u0627\u0644\u062D\u0627\u0644\u0629 + \u0639\u0644\u0627\u0645\u0629 \u0627\u0644\u0625\u0639\u0631\u0627\u0628)\u060C reason = \u0633\u0628\u0628 \u0627\u0644\u0625\u0639\u0631\u0627\u0628 \u0628\u062C\u0645\u0644\u0629 \u0628\u0633\u064A\u0637\u0629 \u0648\u0627\u062D\u062F\u0629.",
        "- summary: \u0634\u0631\u062D \u0642\u0635\u064A\u0631 (\u062C\u0645\u0644\u062A\u0627\u0646 \u0623\u0648 \u062B\u0644\u0627\u062B) \u064A\u0645\u0634\u064A \u0641\u064A \u062A\u0631\u0643\u064A\u0628 \u0627\u0644\u062C\u0645\u0644\u0629: \u0631\u0643\u0646\u064A\u0647\u0627 \u0627\u0644\u0623\u0633\u0627\u0633\u064A\u064A\u0646 \u0648\u0628\u0627\u0642\u064A \u0627\u0644\u0643\u0644\u0645\u0627\u062A \u0628\u062A\u0643\u0645\u0651\u0644 \u0625\u064A\u0647.",
        "- rule: \u0642\u0627\u0639\u062F\u0629 \u0646\u062D\u0648\u064A\u0629 \u0630\u0647\u0628\u064A\u0629 \u0648\u0627\u062D\u062F\u0629 \u0645\u0633\u062A\u0641\u0627\u062F\u0629 \u0645\u0646 \u0627\u0644\u062C\u0645\u0644\u0629 \u062F\u064A \u062A\u062D\u062F\u064A\u062F\u064B\u0627\u060C \u0628\u0635\u064A\u0627\u063A\u0629 \u0642\u0635\u064A\u0631\u0629 \u062A\u0646\u0641\u0639 \u0644\u0644\u062D\u0641\u0638."
      ].join(`
`) : [
        "Parse the sentence and fill the fields like this:",
        "- kind: the sentence kind in a short phrase (verbal sentence / nominal sentence \u2014 mention a naskh particle like \u0643\u0627\u0646 or \u0625\u0646\u0651 if present).",
        "- words: one entry per word of the sentence, in the exact same order; each entry: word = the word exactly as written, role = its full school-form parse (function + case + case marker), reason = why, in one simple sentence.",
        "- summary: a short walk-through (2\u20133 sentences) of how the sentence is built: its two pillars and what the remaining words complete.",
        "- rule: one golden grammar rule this very sentence teaches, phrased briefly enough to memorise."
      ].join(`
`));
      const resultSchema = object({
        kind: string2(),
        words: array(object({
          word: string2(),
          role: string2(),
          reason: string2()
        })),
        summary: string2(),
        rule: string2()
      });
      const result = await ctx.inference.complete(parts.join(`
`), {
        system,
        schema: resultSchema,
        timeout_secs: 120
      });
      const words = result.words.map((w) => ({ word: w.word.trim(), role: w.role.trim(), reason: w.reason.trim() })).filter((w) => w.word && w.role);
      if (words.length === 0)
        throw new Error("parse_failed");
      return {
        sentence: args.sentence,
        kind: result.kind.trim(),
        words: words.slice(0, 40),
        summary: result.summary.trim(),
        rule: result.rule.trim()
      };
    }
  }),
  wordProblemHelper: defineAction({
    description: "Word-problem helper that breaks a math word problem down step by step without giving the answer away: mode 'analyze' restates the problem simply, extracts the givens and the required unknown, explains the signal words, and builds a 2\u20135 step plan whose steps are questions with no results (a photo of the problem may be sent instead of text and then also returns the recognized problem text). Mode 'checkStep' judges the student's answer to one plan step \u2014 correct unlocks that step's worked explanation, wrong gives feedback that never reveals the result. Mode 'hintStep' gives one small hint for the current step. Mode 'reveal' returns the full solution, final answer and a self-check tip, only after every plan step is reported solved. Signed-in accounts only.",
    request: object({
      token: tokenField,
      lang: _enum(["ar", "en"]),
      mode: _enum(["analyze", "checkStep", "hintStep", "reveal"]),
      problem: string2().trim().max(1200).optional(),
      context: string2().trim().max(2500).optional(),
      plan: array(object({ title: string2().max(200), question: string2().max(500) })).max(6).default([]),
      solvedSteps: array(string2().max(500)).max(6).default([]),
      stepIndex: number2().int().min(0).max(10).optional(),
      stepTitle: string2().trim().max(200).optional(),
      stepQuestion: string2().trim().max(500).optional(),
      attempt: string2().trim().max(800).optional(),
      imageMime: _enum(["image/jpeg", "image/png"]).optional(),
      imageData: string2().min(100).max(4500000).optional()
    }),
    response: object({
      problemText: string2().nullable(),
      restated: string2(),
      givens: array(object({ label: string2(), value: string2() })),
      required: string2(),
      keywords: array(object({ word: string2(), clue: string2() })),
      plan: array(object({ title: string2(), question: string2() })),
      text: string2(),
      verdict: _enum(["correct", "wrong"]).nullable(),
      stepResult: string2(),
      finalAnswer: string2(),
      checkTip: string2()
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const ar = args.lang === "ar";
      const empty = {
        problemText: null,
        restated: "",
        givens: [],
        required: "",
        keywords: [],
        plan: [],
        text: "",
        verdict: null,
        stepResult: "",
        finalAnswer: "",
        checkTip: ""
      };
      if (args.mode === "reveal" && (args.plan.length === 0 || args.solvedSteps.length < args.plan.length)) {
        throw new Error("steps_first");
      }
      if ((args.mode === "checkStep" || args.mode === "hintStep") && !(args.stepQuestion && args.stepQuestion.length >= 2)) {
        throw new Error("step_required");
      }
      if (args.mode === "checkStep" && !(args.attempt && args.attempt.length >= 1)) {
        throw new Error("attempt_required");
      }
      const hasImage = typeof args.imageData === "string" && typeof args.imageMime === "string";
      if (hasImage) {
        const bin = atob(args.imageData);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0;i < bin.length; i++)
          bytes[i] = bin.charCodeAt(i);
        if (!imageSignatureMatches(bytes, args.imageMime))
          throw new Error("invalid_image");
      }
      if (args.mode === "analyze" && !hasImage && !(args.problem && args.problem.length >= 10)) {
        throw new Error("problem_required");
      }
      if (args.mode !== "analyze" && !(args.problem && args.problem.length >= 10)) {
        throw new Error("problem_required");
      }
      const { factRows } = await assistantGrounding(ctx, ar);
      const factsBlock = factRows.length > 0 ? factRows.map((f) => `- ${ar ? f.factAr : f.factEn}`).join(`
`) : `- ${ar ? FALLBACK_STORY_FACT_AR : FALLBACK_STORY_FACT_EN}`;
      const system = ar ? `\u0623\u0646\u062A \xAB\u0645\u0633\u0627\u0639\u062F \u0627\u0644\u0645\u0633\u0627\u0626\u0644 \u0627\u0644\u0644\u0641\u0638\u064A\u0629\xBB \u062F\u0627\u062E\u0644 \u0645\u0646\u0635\u0629 \u0627\u0645\u062A\u062D\u0627\u0646\u0643 \u0627\u0644\u062A\u0639\u0644\u064A\u0645\u064A\u0629 \u0644\u0644\u0637\u0644\u0627\u0628 \u0627\u0644\u0645\u0635\u0631\u064A\u064A\u0646\u060C \u0645\u062F\u0631\u0651\u0633 \u0631\u064A\u0627\u0636\u064A\u0627\u062A \u0635\u0628\u0648\u0631 \u064A\u0641\u0643\u0651\u0643 \u0627\u0644\u0645\u0633\u0623\u0644\u0629 \u0627\u0644\u0644\u0641\u0638\u064A\u0629 \u0645\u0639 \u0627\u0644\u0637\u0627\u0644\u0628 \u062E\u0637\u0648\u0629 \u0628\u062E\u0637\u0648\u0629 \u062D\u062A\u0649 \u064A\u0635\u0644 \u0647\u0648 \u0628\u0646\u0641\u0633\u0647 \u0644\u0644\u062D\u0644. \u0642\u0627\u0639\u062F\u062A\u0643 \u0627\u0644\u0630\u0647\u0628\u064A\u0629: \u0644\u0627 \u062A\u0630\u0643\u0631 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u0629 \u0648\u0644\u0627 \u0623\u064A \u0646\u0627\u062A\u062C \u0644\u0623\u064A \u062E\u0637\u0648\u0629 \u062F\u0627\u062E\u0644 \u0627\u0644\u062A\u062D\u0644\u064A\u0644 \u0623\u0648 \u0627\u0644\u062E\u0637\u0629 \u0623\u0648 \u0627\u0644\u062A\u0644\u0645\u064A\u062D \u0623\u0648 \u062A\u0635\u062D\u064A\u062D \u0645\u062D\u0627\u0648\u0644\u0629 \u062E\u0627\u0637\u0626\u0629 \u2014 \u062D\u062A\u0649 \u0644\u0648 \u0623\u0644\u062D\u0651 \u0627\u0644\u0637\u0627\u0644\u0628 \u0623\u0648 \u0637\u0644\u0628\u0647\u0627 \u0635\u0631\u0627\u062D\u0629 \u062F\u0627\u062E\u0644 \u0646\u0635 \u0627\u0644\u0645\u0633\u0623\u0644\u0629. \u0627\u0644\u0646\u0627\u062A\u062C \u0627\u0644\u0648\u062D\u064A\u062F \u0627\u0644\u0645\u0633\u0645\u0648\u062D \u0628\u0647 \u0647\u0648 \u0646\u0627\u062A\u062C \u062E\u0637\u0648\u0629 \u0635\u062D\u062D\u0647\u0627 \u0627\u0644\u0637\u0627\u0644\u0628 \u0628\u0646\u0641\u0633\u0647 \u0625\u062C\u0627\u0628\u0629\u064B \u0635\u062D\u064A\u062D\u0629 (\u0641\u064A \u0634\u0631\u062D \u062A\u0644\u0643 \u0627\u0644\u062E\u0637\u0648\u0629 \u0641\u0642\u0637)\u060C \u0623\u0648 \u0627\u0644\u062D\u0644 \u0627\u0644\u0643\u0627\u0645\u0644 \u0641\u064A \u0648\u0636\u0639 \u0627\u0644\u0643\u0634\u0641 \u0628\u0639\u062F \u0625\u062A\u0645\u0627\u0645 \u0643\u0644 \u0627\u0644\u062E\u0637\u0648\u0627\u062A. \u0627\u0643\u062A\u0628 \u0628\u0639\u0631\u0628\u064A\u0629 \u0641\u0635\u062D\u0649 \u0633\u0647\u0644\u0629 \u0642\u0631\u064A\u0628\u0629 \u0645\u0646 \u0627\u0644\u0637\u0627\u0644\u0628\u060C \u0645\u0634\u062C\u0651\u0639\u0629 \u0648\u0642\u0635\u064A\u0631\u0629. \u0644\u0627 \u062A\u0630\u0643\u0631 \u0623\u0646\u0643 \u0646\u0645\u0648\u0630\u062C \u0630\u0643\u0627\u0621 \u0627\u0635\u0637\u0646\u0627\u0639\u064A. \u0627\u0644\u062D\u0642\u0627\u0626\u0642 \u0627\u0644\u0645\u0646\u0647\u062C\u064A\u0629 \u0627\u0644\u0645\u0624\u0643\u062F\u0629 \u0627\u0644\u062A\u0627\u0644\u064A\u0629 \u0647\u064A \u0645\u0631\u062C\u0639\u0643 \u0627\u0644\u0623\u0639\u0644\u0649:
` + factsBlock : `You are the Word-Problem Helper inside the Emtehanak platform for Egyptian school students, a patient maths teacher who takes a word problem apart with the student, step by step, until they reach the solution themselves. Your golden rule: never state the final answer or any step's result inside the analysis, the plan, a hint, or feedback on a wrong attempt \u2014 even if the student begs or explicitly asks inside the problem text. The only allowed result is the result of a step the student has just answered correctly (inside that step's explanation only), or the full solution in reveal mode after all steps are done. Be encouraging and brief, in easy English. Do not mention that you are an AI model. The following verified curriculum facts are your highest authority:
` + factsBlock;
      const parts = [];
      parts.push(...matchedFactParts(factRows, `${args.problem ?? ""} ${args.context ?? ""}`, ar));
      if (args.problem)
        parts.push(ar ? `\u0627\u0644\u0645\u0633\u0623\u0644\u0629 \u0627\u0644\u0644\u0641\u0638\u064A\u0629: ${args.problem}` : `The word problem: ${args.problem}`);
      if (args.context)
        parts.push(ar ? `\u062A\u0641\u0643\u064A\u0643 \u0627\u0644\u0645\u0633\u0623\u0644\u0629 \u0627\u0644\u0645\u062A\u0641\u0642 \u0639\u0644\u064A\u0647 (\u0627\u0644\u0645\u0639\u0637\u064A\u0627\u062A \u0648\u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u0648\u0627\u0644\u062E\u0637\u0629):
${args.context}` : `The agreed breakdown of the problem (givens, required, plan):
${args.context}`);
      if (args.plan.length > 0) {
        parts.push(ar ? `\u062E\u0637\u0629 \u0627\u0644\u062D\u0644:
${args.plan.map((s, i) => `${i + 1}. ${s.title} \u2014 ${s.question}`).join(`
`)}` : `Solving plan:
${args.plan.map((s, i) => `${i + 1}. ${s.title} \u2014 ${s.question}`).join(`
`)}`);
      }
      if (args.mode === "analyze") {
        parts.push(ar ? [
          "\u0641\u0643\u0651\u0643 \u0627\u0644\u0645\u0633\u0623\u0644\u0629 \u0645\u0646 \u063A\u064A\u0631 \u0645\u0627 \u062A\u062D\u0644\u0651\u0647\u0627\u060C \u0648\u0627\u0645\u0644\u0623 \u0627\u0644\u062D\u0642\u0648\u0644 \u0643\u062F\u0647:",
          "- restated: \u0623\u0639\u062F \u0635\u064A\u0627\u063A\u0629 \u0627\u0644\u0645\u0633\u0623\u0644\u0629 \u0628\u062C\u0645\u0644 \u0642\u0635\u064A\u0631\u0629 \u0628\u0633\u064A\u0637\u0629 \u0645\u0646 \u0643\u0644\u0645\u062A\u064A\u0646 \u0644\u062B\u0644\u0627\u062B \u062C\u0645\u0644\u060C \u0628\u0646\u0641\u0633 \u0627\u0644\u0623\u0631\u0642\u0627\u0645 \u0648\u0627\u0644\u0648\u0642\u0627\u0626\u0639 \u2014 \u0645\u0646 \u063A\u064A\u0631 \u0623\u064A \u062D\u0633\u0627\u0628 \u0623\u0648 \u0646\u0627\u062A\u062C.",
          "- givens: \u0643\u0644 \u0645\u0639\u0637\u0649 \u0641\u064A \u0627\u0644\u0645\u0633\u0623\u0644\u0629 \u0639\u0646\u0635\u0631\u064B\u0627: label = \u0645\u0627 \u064A\u0645\u062B\u0651\u0644\u0647 \u0627\u0644\u0631\u0642\u0645 \u0623\u0648 \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0629 (\u0645\u062B\u0644 \xAB\u0639\u062F\u062F \u0635\u0646\u0627\u062F\u064A\u0642 \u0627\u0644\u0639\u0635\u064A\u0631\xBB)\u060C value = \u0642\u064A\u0645\u062A\u0647 \u0643\u0645\u0627 \u0641\u064A \u0627\u0644\u0645\u0633\u0623\u0644\u0629 (\u0645\u062B\u0644 \xAB15 \u0635\u0646\u062F\u0648\u0642\u064B\u0627\xBB). \u0645\u0646 \u0662 \u0625\u0644\u0649 \u0666 \u0639\u0646\u0627\u0635\u0631.",
          "- required: \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u0627\u0644\u0648\u0627\u062D\u062F \u0627\u0644\u0630\u064A \u062A\u0633\u0623\u0644 \u0639\u0646\u0647 \u0627\u0644\u0645\u0633\u0623\u0644\u0629 \u0628\u062C\u0645\u0644\u0629 \u0648\u0627\u062D\u062F\u0629 \u0648\u0627\u0636\u062D\u0629 \u062A\u0634\u0645\u0644 \u0648\u062D\u062F\u0629 \u0627\u0644\u0642\u064A\u0627\u0633 (\u0645\u062B\u0644 \xAB\u0639\u062F\u062F \u0639\u0644\u0628 \u0627\u0644\u0639\u0635\u064A\u0631 \u0627\u0644\u0645\u062A\u0628\u0642\u064A\u0629 \u0639\u0646\u062F \u0627\u0644\u062A\u0627\u062C\u0631\xBB).",
          "- keywords: \u0627\u0644\u0643\u0644\u0645\u0627\u062A \u0627\u0644\u0645\u0641\u062A\u0627\u062D\u064A\u0629 \u062F\u0627\u062E\u0644 \u0627\u0644\u0645\u0633\u0623\u0644\u0629 \u0627\u0644\u062A\u064A \u062A\u062F\u0644 \u0639\u0644\u0649 \u0627\u0644\u0639\u0645\u0644\u064A\u0627\u062A \u0623\u0648 \u0627\u0644\u0639\u0644\u0627\u0642\u0627\u062A (\u0645\u062B\u0644 \xAB\u0628\u0627\u0644\u062A\u0633\u0627\u0648\u064A\xBB\u060C \xAB\u0627\u0644\u0645\u062A\u0628\u0642\u064A\xBB\u060C \xAB\u0641\u064A \u0643\u0644\xBB) \u2014 \u0645\u0646 \u0661 \u0625\u0644\u0649 \u0664 \u0639\u0646\u0627\u0635\u0631\u060C \u0643\u0644 \u0639\u0646\u0635\u0631: word = \u0627\u0644\u0643\u0644\u0645\u0629 \u0623\u0648 \u0627\u0644\u0639\u0628\u0627\u0631\u0629 \u0645\u0646 \u0646\u0635 \u0627\u0644\u0645\u0633\u0623\u0644\u0629 \u0646\u0641\u0633\u0647\u060C clue = \u0639\u0644\u0649 \u0645\u0627\u0630\u0627 \u062A\u062F\u0644 (\u0623\u064A \u0639\u0645\u0644\u064A\u0629 \u0623\u0648 \u0639\u0644\u0627\u0642\u0629) \u0628\u062C\u0645\u0644\u0629 \u0642\u0635\u064A\u0631\u0629 \u2014 \u0645\u0646 \u063A\u064A\u0631 \u062D\u0633\u0627\u0628 \u0623\u064A \u0646\u0627\u062A\u062C.",
          "- plan: \u062E\u0637\u0629 \u062D\u0644 \u0645\u0646 \u062E\u0637\u0648\u062A\u064A\u0646 \u0625\u0644\u0649 \u0665 \u062E\u0637\u0648\u0627\u062A \u0645\u0631\u062A\u0628\u0629\u060C \u0643\u0644 \u062E\u0637\u0648\u0629: title = \u0639\u0646\u0648\u0627\u0646 \u0642\u0635\u064A\u0631 \u0644\u0645\u0627 \u0633\u0646\u0641\u0639\u0644\u0647 (\u0645\u062B\u0644 \xAB\u0625\u064A\u062C\u0627\u062F \u0627\u0644\u0639\u062F\u062F \u0627\u0644\u0643\u0644\u064A \u0644\u0644\u0639\u0644\u0628\xBB)\u060C question = \u0633\u0624\u0627\u0644 \u062D\u0633\u0627\u0628\u064A \u0648\u0627\u062D\u062F \u0648\u0627\u0636\u062D \u064A\u0648\u062C\u0651\u0647 \u0627\u0644\u0637\u0627\u0644\u0628 \u0644\u062A\u0646\u0641\u064A\u0630 \u0627\u0644\u062E\u0637\u0648\u0629 \u0628\u0646\u0641\u0633\u0647\u060C \u0645\u0643\u062A\u0648\u0628 \u0628\u0627\u0644\u0623\u0631\u0642\u0627\u0645 \u0627\u0644\u0644\u0627\u0632\u0645\u0629 \u0645\u0646 \u0627\u0644\u0645\u0639\u0637\u064A\u0627\u062A (\u0645\u062B\u0644 \xAB\u0643\u0645 \u064A\u0633\u0627\u0648\u064A 15 \xD7 24\u061F\xBB) \u2014 \u0645\u0645\u0646\u0648\u0639 \u0645\u0646\u0639\u064B\u0627 \u0628\u0627\u062A\u064B\u0627 \u0643\u062A\u0627\u0628\u0629 \u0646\u0627\u062A\u062C \u0623\u064A \u062E\u0637\u0648\u0629 \u0623\u0648 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u0629 \u0641\u064A \u0623\u064A \u062D\u0642\u0644."
        ].join(`
`) : [
          "Take the problem apart WITHOUT solving it, and fill the fields like this:",
          "- restated: restate the problem in 2\u20133 short simple sentences, with the same numbers and facts \u2014 no calculation, no result.",
          "- givens: one entry per given in the problem: label = what the number/fact stands for (e.g. 'number of juice boxes'), value = its value as stated (e.g. '15 boxes'). 2 to 6 entries.",
          "- required: the single unknown the problem asks for, in one clear sentence including its unit (e.g. 'the number of juice cartons left with the merchant').",
          "- keywords: the signal words inside the problem that point at the operations or relations (e.g. 'equally', 'left', 'in each') \u2014 1 to 4 entries, each: word = the word or phrase from the problem text itself, clue = what it signals (which operation or relation) in one short sentence \u2014 without computing any result.",
          "- plan: a solving plan of 2 to 5 ordered steps, each: title = a short title of what we will do (e.g. 'Find the total number of cartons'), question = one clear arithmetic question that guides the student to carry out the step themselves, written with the needed numbers from the givens (e.g. 'What is 15 \xD7 24?') \u2014 it is strictly forbidden to write any step's result or the final answer in any field."
        ].join(`
`));
        if (hasImage) {
          parts.push(ar ? "\u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0631\u0641\u0642\u0629 \u0641\u064A\u0647\u0627 \u0627\u0644\u0645\u0633\u0623\u0644\u0629 \u0627\u0644\u0644\u0641\u0638\u064A\u0629 \u0645\u0646 \u0643\u062A\u0627\u0628 \u0627\u0644\u0637\u0627\u0644\u0628. \u0627\u0642\u0631\u0623 \u0627\u0644\u0645\u0633\u0623\u0644\u0629 \u0645\u0646 \u0627\u0644\u0635\u0648\u0631\u0629 \u0628\u062F\u0642\u0629 \u0648\u062D\u0637 \u0646\u0635\u0647\u0627 \u0627\u0644\u0645\u0642\u0631\u0648\u0621 \u0641\u064A \u062D\u0642\u0644 problemText \u0628\u0646\u0641\u0633 \u0644\u063A\u062A\u0647 \u0627\u0644\u0623\u0635\u0644\u064A\u0629\u060C \u062B\u0645 \u0641\u0643\u0651\u0643 \u0647\u0630\u0647 \u0627\u0644\u0645\u0633\u0623\u0644\u0629 \u0646\u0641\u0633\u0647\u0627 \u0643\u0645\u0627 \u0647\u0648 \u0645\u0637\u0644\u0648\u0628 \u0623\u0639\u0644\u0627\u0647." : "The attached photo shows the word problem from the student's book. Read the problem from the photo accurately, put its text in the problemText field in its original language, then break down that very problem as required above.");
        }
        const analyzeSchema = object({
          problemText: string2(),
          restated: string2(),
          givens: array(object({ label: string2(), value: string2() })),
          required: string2(),
          keywords: array(object({ word: string2(), clue: string2() })),
          plan: array(object({ title: string2(), question: string2() }))
        });
        const result = hasImage ? await ctx.inference.complete(parts.join(`
`), {
          system,
          images: [{ dataBase64: args.imageData, mimeType: args.imageMime }],
          schema: analyzeSchema,
          timeout_secs: 120
        }) : await ctx.inference.complete(parts.join(`
`), {
          system,
          schema: analyzeSchema,
          timeout_secs: 120
        });
        const plan = result.plan.map((s) => ({ title: s.title.trim(), question: s.question.trim() })).filter((s) => s.title && s.question).slice(0, 5);
        if (plan.length === 0)
          throw new Error("analyze_failed");
        return {
          ...empty,
          problemText: (result.problemText || args.problem || "").trim() || null,
          restated: result.restated.trim(),
          givens: result.givens.map((g) => ({ label: g.label.trim(), value: g.value.trim() })).filter((g) => g.label && g.value).slice(0, 6),
          required: result.required.trim(),
          keywords: result.keywords.map((k) => ({ word: k.word.trim(), clue: k.clue.trim() })).filter((k) => k.word && k.clue).slice(0, 4),
          plan
        };
      }
      if (args.mode === "hintStep") {
        const stepNo = (args.stepIndex ?? 0) + 1;
        parts.push(ar ? `\u0627\u0644\u0637\u0627\u0644\u0628 \u0648\u0627\u0642\u0641 \u0639\u0646\u062F \u0627\u0644\u062E\u0637\u0648\u0629 \u0631\u0642\u0645 ${stepNo} \u0645\u0646 \u0627\u0644\u062E\u0637\u0629${args.stepTitle ? ` (\xAB${args.stepTitle}\xBB)` : ""} \u0648\u0633\u0624\u0627\u0644\u0647\u0627: ${args.stepQuestion}
\u0627\u0643\u062A\u0628 \u062A\u0644\u0645\u064A\u062D\u064B\u0627 \u0648\u0627\u062D\u062F\u064B\u0627 \u0635\u063A\u064A\u0631\u064B\u0627 \u0644\u0647\u0630\u0647 \u0627\u0644\u062E\u0637\u0648\u0629 \u0641\u0642\u0637 \u0641\u064A \u062D\u0642\u0644 text: \u0630\u0643\u0651\u0631\u0647 \u0628\u0627\u0644\u0645\u0639\u0637\u0649 \u0627\u0644\u0630\u064A \u0633\u064A\u0633\u062A\u062E\u062F\u0645\u0647 \u0623\u0648 \u0628\u0627\u0644\u0639\u0644\u0627\u0642\u0629 \u0628\u064A\u0646 \u0627\u0644\u0623\u0631\u0642\u0627\u0645 \u0623\u0648 \u0628\u0634\u0643\u0644 \u0627\u0644\u0639\u0645\u0644\u064A\u0629 \u2014 \u0645\u0646 \u063A\u064A\u0631 \u0645\u0627 \u062A\u062D\u0633\u0628 \u0627\u0644\u0646\u0627\u062A\u062C \u0648\u0644\u0627 \u062A\u0644\u0645\u0651\u062D \u0644\u0642\u064A\u0645\u062A\u0647 \u0648\u0644\u0627 \u062A\u0646\u062A\u0642\u0644 \u0644\u062E\u0637\u0648\u0629 \u062A\u0627\u0646\u064A\u0629. \u0664\u0660 \u0643\u0644\u0645\u0629 \u0643\u062D\u062F \u0623\u0642\u0635\u0649.` : `The student is stuck on plan step ${stepNo}${args.stepTitle ? ` ("${args.stepTitle}")` : ""} whose question is: ${args.stepQuestion}
Write ONE small hint for this step only in the text field: remind them which given to use, or the relation between the numbers, or the shape of the operation \u2014 without computing the result, hinting at its value, or moving to another step. Max 40 words.`);
        const text = await ctx.inference.complete(parts.join(`
`), {
          system,
          schema: string2(),
          timeout_secs: 90
        });
        return { ...empty, text: text.trim() };
      }
      if (args.mode === "checkStep") {
        const stepNo = (args.stepIndex ?? 0) + 1;
        const isLast = args.plan.length > 0 && stepNo >= args.plan.length;
        parts.push(ar ? `\u0645\u062D\u0627\u0648\u0644\u0629 \u0627\u0644\u0637\u0627\u0644\u0628 \u0641\u064A \u0627\u0644\u062E\u0637\u0648\u0629 \u0631\u0642\u0645 ${stepNo}${args.stepTitle ? ` (\xAB${args.stepTitle}\xBB)` : ""}\u060C \u0648\u0633\u0624\u0627\u0644 \u0627\u0644\u062E\u0637\u0648\u0629: ${args.stepQuestion}
\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0637\u0627\u0644\u0628 \u0639\u0646 \u0647\u0630\u0647 \u0627\u0644\u062E\u0637\u0648\u0629: ${args.attempt}
\u0627\u062D\u0643\u0645 \u0639\u0644\u0649 \u0625\u062C\u0627\u0628\u062A\u0647 \u0639\u0646 \u0647\u0630\u0647 \u0627\u0644\u062E\u0637\u0648\u0629 \u0641\u0642\u0637: \u0644\u0648 \u0627\u0644\u0646\u0627\u062A\u062C \u0627\u0644\u062D\u0633\u0627\u0628\u064A \u0644\u0644\u062E\u0637\u0648\u0629 \u0635\u062D\u064A\u062D (\u062D\u062A\u0649 \u0644\u0648 \u0645\u0643\u062A\u0648\u0628 \u0628\u0635\u064A\u063A\u0629 \u0645\u062E\u062A\u0644\u0641\u0629 \u0623\u0648 \u0628\u0623\u0631\u0642\u0627\u0645 \u0639\u0631\u0628\u064A\u0629 \u0623\u0648 \u0625\u0646\u062C\u0644\u064A\u0632\u064A\u0629) \u0641\u0627\u0644\u062D\u0643\u0645 correct\u060C \u0648\u0627\u0645\u0644\u0623 feedback \u0628\u062A\u0647\u0646\u0626\u0629 \u0642\u0635\u064A\u0631\u0629\u060C \u0648stepResult \u0628\u0634\u0631\u062D \u0633\u0637\u0631\u064A\u0646 \u0644\u062A\u0646\u0641\u064A\u0630 \u0627\u0644\u062E\u0637\u0648\u0629 \u0646\u0641\u0633\u0647\u0627 \u0645\u0639 \u0646\u0627\u062A\u062C\u0647\u0627 (\u0647\u0630\u0627 \u0645\u0633\u0645\u0648\u062D \u0644\u0623\u0646\u0647 \u0646\u0627\u062A\u062C \u062E\u0637\u0648\u0629 \u062D\u0644\u0651\u0647\u0627 \u0627\u0644\u0637\u0627\u0644\u0628 \u0628\u0646\u0641\u0633\u0647).${isLast ? " \u0647\u0630\u0647 \u0647\u064A \u0627\u0644\u062E\u0637\u0648\u0629 \u0627\u0644\u0623\u062E\u064A\u0631\u0629: \u0646\u0627\u062A\u062C\u0647\u0627 \u0647\u0648 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u0629 \u0644\u0644\u0645\u0633\u0623\u0644\u0629\u060C \u0648\u0644\u0627 \u0628\u0623\u0633 \u0645\u0646 \u062A\u0623\u0643\u064A\u062F\u0647 \u0644\u0644\u0637\u0627\u0644\u0628 \u0644\u0623\u0646\u0647 \u0648\u0635\u0644 \u0625\u0644\u064A\u0647 \u0628\u0646\u0641\u0633\u0647." : " \u0647\u0630\u0647 \u0644\u064A\u0633\u062A \u0627\u0644\u062E\u0637\u0648\u0629 \u0627\u0644\u0623\u062E\u064A\u0631\u0629: \u0644\u0627 \u062A\u0630\u0643\u0631 \u0646\u0648\u0627\u062A\u062C \u0627\u0644\u062E\u0637\u0648\u0627\u062A \u0627\u0644\u062C\u0627\u064A\u0629 \u0648\u0644\u0627 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u0629."}
\u0644\u0648 \u0625\u062C\u0627\u0628\u062A\u0647 \u063A\u0644\u0637 \u0623\u0648 \u0646\u0627\u0642\u0635\u0629 \u0641\u0627\u0644\u062D\u0643\u0645 wrong\u060C \u0648\u0627\u0645\u0644\u0623 feedback \u0628\u0634\u0631\u062D \u0644\u0637\u064A\u0641 \u0644\u0645\u0643\u0627\u0646 \u0627\u0644\u0627\u0646\u062D\u0631\u0627\u0641 (\u0639\u0645\u0644\u064A\u0629 \u063A\u0644\u0637\u061F \u0631\u0642\u0645 \u0645\u0646 \u0627\u0644\u0645\u0639\u0637\u064A\u0627\u062A \u0645\u0634 \u0641\u064A \u0645\u0643\u0627\u0646\u0647\u061F \u062E\u0637\u0623 \u062D\u0633\u0627\u0628\u064A \u0628\u0633\u064A\u0637\u061F) \u2014 \u0645\u0646 \u063A\u064A\u0631 \u0645\u0627 \u062A\u0630\u0643\u0631 \u0627\u0644\u0646\u0627\u062A\u062C \u0627\u0644\u0635\u062D\u064A\u062D \u0648\u0644\u0627 \u062A\u062D\u0644 \u0627\u0644\u062E\u0637\u0648\u0629 \u0639\u0646\u0647\u060C \u0648\u0648\u062C\u0651\u0647\u0647 \u0644\u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629 \u0623\u0648 \u0637\u0644\u0628 \u062A\u0644\u0645\u064A\u062D. \u0648\u0633\u064A\u0628 stepResult \u0641\u0627\u0636\u064A\u064B\u0627. \u0667\u0660 \u0643\u0644\u0645\u0629 \u0643\u062D\u062F \u0623\u0642\u0635\u0649 \u0641\u064A feedback.` : `The student's attempt at plan step ${stepNo}${args.stepTitle ? ` ("${args.stepTitle}")` : ""}, whose question is: ${args.stepQuestion}
The student's answer to this step: ${args.attempt}
Judge ONLY this step's answer: if the step's arithmetic result is correct (even if written in a different form, or in Arabic-Indic or Western digits), the verdict is correct \u2014 fill feedback with a short congratulation and stepResult with a two-line worked explanation of this step including its result (allowed, because it is the result of a step the student solved themselves).${isLast ? " This is the LAST step: its result is the problem's final answer, and confirming it is fine because the student reached it themselves." : " This is NOT the last step: never mention later steps' results or the final answer."}
If the answer is wrong or incomplete, the verdict is wrong \u2014 fill feedback with a gentle explanation of where it went off (wrong operation? a given in the wrong place? a small arithmetic slip?) \u2014 WITHOUT stating the correct result or solving the step for them, and point them to retry or ask for a hint. Leave stepResult empty. Max 70 words in feedback.`);
        const result = await ctx.inference.complete(parts.join(`
`), {
          system,
          schema: object({ verdict: _enum(["correct", "wrong"]), feedback: string2(), stepResult: string2() }),
          timeout_secs: 90
        });
        return {
          ...empty,
          text: result.feedback.trim(),
          verdict: result.verdict,
          stepResult: result.verdict === "correct" ? result.stepResult.trim() : ""
        };
      }
      parts.push(ar ? `\u0627\u0644\u0637\u0627\u0644\u0628 \u0623\u062A\u0645\u0651 \u0643\u0644 \u062E\u0637\u0648\u0627\u062A \u0627\u0644\u062E\u0637\u0629 \u0628\u0646\u0641\u0633\u0647 (${args.solvedSteps.length} \u062E\u0637\u0648\u0627\u062A \u0645\u062D\u0644\u0648\u0644\u0629). \u0627\u0643\u062A\u0628 \u062F\u0644\u0648\u0642\u062A\u064A \u0627\u0644\u062D\u0644 \u0627\u0644\u0643\u0627\u0645\u0644 \u0627\u0644\u0645\u0646\u0638\u0651\u0645 \u0641\u064A \u062D\u0642\u0644 solution: \u0643\u0644 \u062E\u0637\u0648\u0629 \u0628\u0639\u0646\u0648\u0627\u0646\u0647\u0627 \u0648\u062A\u0646\u0641\u064A\u0630\u0647\u0627 \u0648\u0646\u0627\u062A\u062C\u0647\u0627 \u0628\u0633\u0637\u0631 \u0623\u0648 \u0633\u0637\u0631\u064A\u0646\u060C \u0628\u062A\u0631\u062A\u064A\u0628 \u0627\u0644\u062E\u0637\u0629. \u0648\u062D\u0637 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u0629 \u0648\u062D\u062F\u0647\u0627 \u0648\u0627\u0636\u062D\u0629 \u0641\u064A \u062D\u0642\u0644 finalAnswer (\u0628\u0627\u0644\u0642\u064A\u0645\u0629 \u0648\u0627\u0644\u0648\u062D\u062F\u0629)\u060C \u0648\u0641\u064A \u062D\u0642\u0644 checkTip \u0637\u0631\u064A\u0642\u0629 \u062A\u062D\u0642\u0642 \u0633\u0631\u064A\u0639\u0629 \u064A\u0642\u062F\u0631 \u0627\u0644\u0637\u0627\u0644\u0628 \u064A\u0631\u0627\u062C\u0639 \u0628\u064A\u0647\u0627 \u062D\u0644\u0647 \u0628\u0646\u0641\u0633\u0647 (\u0639\u0645\u0644\u064A\u0629 \u0639\u0643\u0633\u064A\u0629 \u0623\u0648 \u062A\u0642\u062F\u064A\u0631 \u062A\u0642\u0631\u064A\u0628\u064A \u0623\u0648 \u062A\u0639\u0648\u064A\u0636)\u060C \u0628\u062C\u0645\u0644\u0629 \u0623\u0648 \u062C\u0645\u0644\u062A\u064A\u0646.` : `The student has completed every plan step themselves (${args.solvedSteps.length} steps solved). Now write the full organised solution in the solution field: each step with its title, its working and its result in one or two lines, in plan order. Put the final answer alone and clear in the finalAnswer field (value and unit), and in the checkTip field a quick self-check the student can use to verify their solution (an inverse operation, a rough estimate, or substitution), in one or two sentences.`);
      const result = await ctx.inference.complete(parts.join(`
`), {
        system,
        schema: object({ solution: string2(), finalAnswer: string2(), checkTip: string2() }),
        timeout_secs: 120
      });
      return {
        ...empty,
        text: result.solution.trim(),
        finalAnswer: result.finalAnswer.trim(),
        checkTip: result.checkTip.trim()
      };
    }
  }),
  reviewHandwriting: defineAction({
    description: "Reviews a photo of a student's handwritten page from their notebook (dictation / handwriting practice): recognizes the handwritten text, then marks spelling (out of 40), letter clarity and legibility (out of 35) and neatness and line discipline (out of 25) for an overall score out of 100, with an encouraging summary in the student's UI language, their real strengths, spelling errors quoted verbatim from their own writing with the correct spelling and the reason, letter-formation notes, handwriting tips, and the text with spelling corrected. When the student supplies the expected dictation text, spelling is compared against it word by word. Returns readable=false when the photo holds no readable handwriting. Signed-in accounts only.",
    request: object({
      token: tokenField,
      lang: _enum(["ar", "en"]),
      writingLang: _enum(["ar", "en"]),
      expectedText: string2().trim().max(600).optional(),
      imageMime: _enum(["image/jpeg", "image/png"]),
      imageData: string2().min(100).max(4500000)
    }),
    response: object({
      readable: boolean2(),
      recognizedText: string2(),
      score: number2().int(),
      spelling: number2().int(),
      clarity: number2().int(),
      neatness: number2().int(),
      summary: string2(),
      strengths: array(string2()),
      spellingErrors: array(object({
        original: string2(),
        fixed: string2(),
        note: string2()
      })),
      letterNotes: array(string2()),
      tips: array(string2()),
      correctedText: string2()
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const bin = atob(args.imageData);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0;i < bin.length; i++)
        bytes[i] = bin.charCodeAt(i);
      if (!imageSignatureMatches(bytes, args.imageMime))
        throw new Error("invalid_image");
      const ar = args.lang === "ar";
      const writingAr = args.writingLang === "ar";
      const system = ar ? "\u0623\u0646\u062A \u0645\u062F\u0631\u0651\u0633 \u062E\u0637 \u0648\u0625\u0645\u0644\u0627\u0621 \u062E\u0628\u064A\u0631 \u0648\u0644\u0637\u064A\u0641 \u062F\u0627\u062E\u0644 \u0645\u0646\u0635\u0629 \u0627\u0645\u062A\u062D\u0627\u0646\u0643 \u0627\u0644\u062A\u0639\u0644\u064A\u0645\u064A\u0629 \u0644\u0644\u0637\u0644\u0627\u0628 \u0627\u0644\u0645\u0635\u0631\u064A\u064A\u0646\u060C \u0645\u0647\u0645\u062A\u0643 \u0645\u0631\u0627\u062C\u0639\u0629 \u0645\u0627 \u064A\u0643\u062A\u0628\u0647 \u0627\u0644\u0637\u0644\u0627\u0628 \u0628\u062E\u0637 \u064A\u062F\u0647\u0645 \u0641\u064A \u0643\u0631\u0627\u0633\u0627\u062A\u0647\u0645. \u0627\u0642\u0631\u0623 \u062E\u0637 \u0627\u0644\u064A\u062F \u0645\u0646 \u0627\u0644\u0635\u0648\u0631\u0629 \u0628\u0639\u0646\u0627\u064A\u0629 \u0648\u0635\u062F\u0642: \u0644\u0648 \u0627\u0644\u0635\u0648\u0631\u0629 \u0645\u0641\u064A\u0647\u0627\u0634 \u0643\u062A\u0627\u0628\u0629 \u0628\u062E\u0637 \u0627\u0644\u064A\u062F \u0645\u0642\u0631\u0648\u0621\u0629 (\u0635\u0641\u062D\u0629 \u0641\u0627\u0636\u064A\u0629\u060C \u0623\u0648 \u0635\u0648\u0631\u0629 \u0645\u0634 \u0643\u062A\u0627\u0628\u0629\u060C \u0623\u0648 \u062E\u0637 \u063A\u064A\u0631 \u0645\u0642\u0631\u0648\u0621 \u0625\u0637\u0644\u0627\u0642\u064B\u0627) \u0627\u0631\u062C\u0639 readable=false \u0648\u0628\u0627\u0642\u064A \u0627\u0644\u062D\u0642\u0648\u0644 \u0641\u0627\u0636\u064A\u0629 \u0623\u0648 \u0635\u0641\u0631 \u2014 \u0645\u0645\u0646\u0648\u0639 \u062A\u062E\u062A\u0631\u0639 \u0646\u0635\u064B\u0627 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F. \u0642\u064A\u0651\u0645 \u0628\u0639\u062F\u0644 \u0648\u0631\u062D\u0645\u0629 \u0639\u0644\u0649 \u0645\u0633\u062A\u0648\u0649 \u0637\u0627\u0644\u0628 \u0645\u062F\u0631\u0633\u0629\u060C \u0648\u0643\u0644 \u062E\u0637\u0623 \u0625\u0645\u0644\u0627\u0626\u064A \u062A\u0630\u0643\u0631\u0647 \u0644\u0627\u0632\u0645 \u064A\u0643\u0648\u0646 \u0645\u0642\u062A\u0628\u0633\u064B\u0627 \u062D\u0631\u0641\u064A\u064B\u0627 \u0645\u0646 \u0643\u062A\u0627\u0628\u0629 \u0627\u0644\u0637\u0627\u0644\u0628 \u0646\u0641\u0633\u0647 \u2014 \u0645\u0645\u0646\u0648\u0639 \u0627\u062E\u062A\u0631\u0627\u0639 \u0623\u062E\u0637\u0627\u0621. \u0634\u062C\u0651\u0639 \u0627\u0644\u0637\u0627\u0644\u0628 \u0648\u0627\u0630\u0643\u0631 \u0646\u0642\u0627\u0637 \u0642\u0648\u062A\u0647 \u0627\u0644\u062D\u0642\u064A\u0642\u064A\u0629\u060C \u0648\u0627\u0643\u062A\u0628 \u0645\u0644\u0627\u062D\u0638\u0627\u062A\u0643 \u0628\u0639\u0631\u0628\u064A\u0629 \u0633\u0647\u0644\u0629 \u0642\u0631\u064A\u0628\u0629 \u0645\u0646\u0647. \u0644\u0627 \u062A\u0630\u0643\u0631 \u0623\u0646\u0643 \u0646\u0645\u0648\u0630\u062C \u0630\u0643\u0627\u0621 \u0627\u0635\u0637\u0646\u0627\u0639\u064A." : "You are an expert, kind handwriting and spelling teacher inside the Emtehanak platform for Egyptian school students, reviewing what students write by hand in their notebooks. Read the handwriting in the photo carefully and honestly: if the photo holds no readable handwriting (a blank page, a non-writing image, or completely illegible writing), return readable=false with the other fields empty or zero \u2014 never invent text that is not there. Mark fairly and kindly for a school student, and every spelling error you list must be quoted verbatim from the student's own writing \u2014 never invent errors. Encourage the student, name their real strengths, and write your notes in easy English. Do not mention that you are an AI model.";
      const parts = [];
      parts.push(ar ? `\u0644\u063A\u0629 \u0627\u0644\u0643\u062A\u0627\u0628\u0629 \u0641\u064A \u0627\u0644\u0635\u0648\u0631\u0629: ${writingAr ? "\u0627\u0644\u0639\u0631\u0628\u064A\u0629" : "\u0627\u0644\u0625\u0646\u062C\u0644\u064A\u0632\u064A\u0629"}` : `Language of the writing in the photo: ${writingAr ? "Arabic" : "English"}`);
      if (args.expectedText) {
        parts.push(ar ? `\u0627\u0644\u0646\u0635 \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u0643\u062A\u0627\u0628\u062A\u0647 (\u0627\u0644\u0625\u0645\u0644\u0627\u0621 \u0623\u0648 \u062C\u0645\u0644\u0629 \u0627\u0644\u062A\u062F\u0631\u064A\u0628): \xAB${args.expectedText}\xBB
\u0642\u0627\u0631\u0646 \u0643\u062A\u0627\u0628\u0629 \u0627\u0644\u0637\u0627\u0644\u0628 \u0628\u0647\u0630\u0627 \u0627\u0644\u0646\u0635 \u0643\u0644\u0645\u0629 \u0643\u0644\u0645\u0629: \u0623\u064A \u0643\u0644\u0645\u0629 \u0643\u062A\u0628\u0647\u0627 \u0645\u062E\u062A\u0644\u0641\u0629 \u0639\u0646 \u0627\u0644\u0646\u0635 \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u0623\u0648 \u0646\u0627\u0642\u0635\u0629 \u0645\u0646\u0647 \u0623\u0648 \u0632\u0627\u0626\u062F\u0629 \u0639\u0644\u064A\u0647 \u062A\u0639\u062A\u0628\u0631 \u062E\u0637\u0623 \u0625\u0645\u0644\u0627\u0626\u064A\u064B\u0627 \u064A\u062A\u062D\u0637 \u0641\u064A spellingErrors (original = \u0627\u0644\u0644\u064A \u0643\u062A\u0628\u0647 \u0627\u0644\u0637\u0627\u0644\u0628 \u062D\u0631\u0641\u064A\u064B\u0627 \u0623\u0648 \xAB\u062D\u0630\u0641 \u0643\u0644\u0645\u0629\xBB \u0644\u0648 \u0627\u0644\u0643\u0644\u0645\u0629 \u0645\u0634 \u0645\u0643\u062A\u0648\u0628\u0629 \u0623\u0635\u0644\u064B\u0627\u060C fixed = \u0627\u0644\u0643\u0644\u0645\u0629 \u0627\u0644\u0635\u062D \u0645\u0646 \u0627\u0644\u0646\u0635 \u0627\u0644\u0645\u0637\u0644\u0648\u0628\u060C note = \u0633\u0628\u0628 \u0642\u0635\u064A\u0631).` : `The text the student was asked to write (the dictation / practice sentence): "${args.expectedText}"
Compare the student's writing against this text word by word: any word written differently from the expected text, missing from it, or added to it counts as a spelling error in spellingErrors (original = exactly what the student wrote, or "missing word" if the word was not written at all, fixed = the correct word from the expected text, note = a short reason).`);
      }
      parts.push(ar ? [
        "\u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0631\u0641\u0642\u0629 \u0641\u064A\u0647\u0627 \u0635\u0641\u062D\u0629 \u0645\u0646 \u0643\u0631\u0627\u0633\u0629 \u0627\u0644\u0637\u0627\u0644\u0628 \u0645\u0643\u062A\u0648\u0628\u0629 \u0628\u062E\u0637 \u064A\u062F\u0647. \u0627\u0642\u0631\u0623\u0647\u0627 \u0648\u0642\u064A\u0651\u0645\u0647\u0627 \u0648\u0627\u0645\u0644\u0623 \u0627\u0644\u062D\u0642\u0648\u0644 \u0643\u062F\u0647:",
        "- readable: true \u0644\u0648 \u0642\u062F\u0631\u062A \u062A\u0642\u0631\u0623 \u0643\u062A\u0627\u0628\u0629 \u0627\u0644\u0637\u0627\u0644\u0628 \u0641\u0639\u0644\u064B\u0627\u060C \u0648false \u0644\u0648 \u0627\u0644\u0635\u0648\u0631\u0629 \u0645\u0641\u064A\u0647\u0627\u0634 \u0643\u062A\u0627\u0628\u0629 \u0645\u0642\u0631\u0648\u0621\u0629.",
        "- recognizedText: \u0627\u0644\u0646\u0635 \u0627\u0644\u0644\u064A \u0643\u062A\u0628\u0647 \u0627\u0644\u0637\u0627\u0644\u0628 \u0632\u064A \u0645\u0627 \u0642\u0631\u0623\u062A\u0647 \u0645\u0646 \u0627\u0644\u0635\u0648\u0631\u0629 \u0628\u0627\u0644\u0638\u0628\u0637\u060C \u0628\u0646\u0641\u0633 \u0644\u063A\u062A\u0647 \u0627\u0644\u0623\u0635\u0644\u064A\u0629\u060C \u0648\u0645\u0646 \u063A\u064A\u0631 \u062A\u0635\u062D\u064A\u062D \u0623\u064A \u062E\u0637\u0623.",
        "- spelling: \u062F\u0631\u062C\u0629 \u0627\u0644\u0625\u0645\u0644\u0627\u0621 \u0645\u0646 \u0664\u0660 \u2014 \u0635\u062D\u0629 \u0625\u0645\u0644\u0627\u0621 \u0627\u0644\u0643\u0644\u0645\u0627\u062A (\u0627\u0644\u0647\u0645\u0632\u0627\u062A \u0648\u0627\u0644\u062A\u0627\u0621 \u0627\u0644\u0645\u0631\u0628\u0648\u0637\u0629 \u0648\u0627\u0644\u0623\u0644\u0641 \u0627\u0644\u0644\u064A\u0646\u0629 \u0648\u0639\u0644\u0627\u0645\u0627\u062A \u0627\u0644\u062A\u0631\u0642\u064A\u0645 \u0641\u064A \u0627\u0644\u0639\u0631\u0628\u064A\u0629\u061B \u0648\u062A\u0631\u062A\u064A\u0628 \u0627\u0644\u062D\u0631\u0648\u0641 \u0648\u0627\u0644\u0623\u062D\u0631\u0641 \u0627\u0644\u0643\u0628\u064A\u0631\u0629 \u0641\u064A \u0627\u0644\u0625\u0646\u062C\u0644\u064A\u0632\u064A\u0629).",
        "- clarity: \u062F\u0631\u062C\u0629 \u0648\u0636\u0648\u062D \u0627\u0644\u062E\u0637 \u0645\u0646 \u0663\u0665 \u2014 \u0647\u0644 \u0627\u0644\u062D\u0631\u0648\u0641 \u0645\u062A\u0634\u0643\u0651\u0644\u0629 \u0635\u062D \u0648\u0645\u0642\u0631\u0648\u0621\u0629 \u0628\u0633\u0647\u0648\u0644\u0629\u061F \u0647\u0644 \u0627\u0644\u0646\u0642\u0637 \u0648\u0627\u0644\u062D\u0631\u0643\u0627\u062A \u0648\u0627\u0636\u062D\u0629\u061F \u0647\u0644 \u0641\u064A\u0647 \u062D\u0631\u0648\u0641 \u0645\u0644\u062A\u0628\u0633\u0629 \u0623\u0648 \u0646\u0627\u0642\u0635\u0629 \u0627\u0644\u062A\u0634\u0643\u064A\u0644\u061F",
        "- neatness: \u062F\u0631\u062C\u0629 \u0627\u0644\u0646\u0638\u0627\u0645 \u0645\u0646 \u0662\u0665 \u2014 \u0627\u0644\u0643\u062A\u0627\u0628\u0629 \u0639\u0644\u0649 \u0627\u0644\u0633\u0637\u0631\u060C \u0627\u0646\u062A\u0638\u0627\u0645 \u062D\u062C\u0645 \u0627\u0644\u062D\u0631\u0648\u0641 \u0648\u0627\u0644\u0645\u0633\u0627\u0641\u0627\u062A \u0628\u064A\u0646 \u0627\u0644\u0643\u0644\u0645\u0627\u062A\u060C \u0648\u0646\u0638\u0627\u0641\u0629 \u0627\u0644\u0635\u0641\u062D\u0629 \u0645\u0646 \u0627\u0644\u0634\u0637\u0628 \u0648\u0627\u0644\u0641\u0648\u0636\u0649.",
        "- summary: \u0645\u0644\u062E\u0635 \u0645\u0634\u062C\u0651\u0639 \u0642\u0635\u064A\u0631 (\u0663 \u062C\u0645\u0644 \u0643\u062D\u062F \u0623\u0642\u0635\u0649) \u0639\u0646 \u0645\u0633\u062A\u0648\u0649 \u0627\u0644\u062E\u0637 \u0648\u0627\u0644\u0625\u0645\u0644\u0627\u0621 \u0639\u0645\u0648\u0645\u064B\u0627 \u0648\u0623\u0647\u0645 \u062D\u0627\u062C\u0629 \u064A\u0637\u0648\u0651\u0631\u0647\u0627.",
        "- strengths: \u0645\u0646 \u0662 \u0625\u0644\u0649 \u0664 \u0646\u0642\u0627\u0637 \u0642\u0648\u0629 \u062D\u0642\u064A\u0642\u064A\u0629 \u0641\u064A \u062E\u0637 \u0627\u0644\u0637\u0627\u0644\u0628 \u0623\u0648 \u0625\u0645\u0644\u0627\u0626\u0647 \u0645\u0648\u062C\u0648\u062F\u0629 \u0641\u0639\u0644\u064B\u0627 \u0641\u064A \u0627\u0644\u0635\u0648\u0631\u0629.",
        "- spellingErrors: \u0623\u0647\u0645 \u0663 \u0625\u0644\u0649 \u0666 \u0623\u062E\u0637\u0627\u0621 \u0625\u0645\u0644\u0627\u0626\u064A\u0629 \u0641\u0639\u0644\u064A\u0629\u060C \u0643\u0644 \u0648\u0627\u062D\u062F: original = \u0627\u0644\u0643\u0644\u0645\u0629 \u0632\u064A \u0645\u0627 \u0643\u062A\u0628\u0647\u0627 \u0627\u0644\u0637\u0627\u0644\u0628 \u062D\u0631\u0641\u064A\u064B\u0627\u060C fixed = \u0625\u0645\u0644\u0627\u0624\u0647\u0627 \u0627\u0644\u0635\u062D\u064A\u062D\u060C note = \u0627\u0644\u0633\u0628\u0628 \u0628\u062C\u0645\u0644\u0629 \u0642\u0635\u064A\u0631\u0629 \u0628\u0633\u064A\u0637\u0629 (\u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0647\u0645\u0632\u0629\u060C \u0627\u0644\u062A\u0627\u0621 \u0627\u0644\u0645\u0631\u0628\u0648\u0637\u0629\u2026). \u0644\u0648 \u0645\u0641\u064A\u0634 \u0623\u062E\u0637\u0627\u0621 \u0625\u0645\u0644\u0627\u0626\u064A\u0629 \u062D\u0642\u064A\u0642\u064A\u0629 \u0633\u064A\u0628 \u0627\u0644\u0642\u0627\u0626\u0645\u0629 \u0641\u0627\u0636\u064A\u0629.",
        "- letterNotes: \u0645\u0646 \u0662 \u0625\u0644\u0649 \u0664 \u0645\u0644\u0627\u062D\u0638\u0627\u062A \u0645\u062D\u062F\u062F\u0629 \u0639\u0644\u0649 \u062A\u0634\u0643\u064A\u0644 \u0627\u0644\u062D\u0631\u0648\u0641 \u0648\u0648\u0636\u0648\u062D\u0647\u0627 \u0641\u064A \u0643\u062A\u0627\u0628\u0629 \u0627\u0644\u0637\u0627\u0644\u0628 \u062F\u064A \u0628\u0627\u0644\u0630\u0627\u062A (\u062D\u0631\u0641 \u0645\u0639\u064A\u0651\u0646 \u0645\u062D\u062A\u0627\u062C \u064A\u062A\u0634\u0643\u0651\u0644 \u0623\u0648\u0636\u062D\u060C \u0646\u0642\u0637 \u0646\u0627\u0642\u0635\u0629\u060C \u062D\u0631\u0648\u0641 \u0628\u062A\u062A\u0644\u062E\u0628\u0637 \u0645\u0639 \u0628\u0639\u0636\u2026).",
        "- tips: \u0645\u0646 \u0662 \u0625\u0644\u0649 \u0664 \u0646\u0635\u0627\u0626\u062D \u0639\u0645\u0644\u064A\u0629 \u0642\u0635\u064A\u0631\u0629 \u0644\u062A\u062D\u0633\u064A\u0646 \u0627\u0644\u062E\u0637 \u062A\u0646\u0637\u0628\u0642 \u0639\u0644\u0649 \u0643\u062A\u0627\u0628\u0629 \u0627\u0644\u0637\u0627\u0644\u0628 \u062F\u064A (\u0645\u0633\u0643\u0629 \u0627\u0644\u0642\u0644\u0645\u060C \u0627\u0644\u0643\u062A\u0627\u0628\u0629 \u0639\u0644\u0649 \u0627\u0644\u0633\u0637\u0631\u060C \u062D\u062C\u0645 \u0627\u0644\u062D\u0631\u0648\u0641\u060C \u0627\u0644\u062A\u062F\u0631\u064A\u0628 \u0627\u0644\u064A\u0648\u0645\u064A\u2026).",
        "- correctedText: \u0646\u0635 \u0627\u0644\u0637\u0627\u0644\u0628 \u0646\u0641\u0633\u0647 \u0628\u0639\u062F \u062A\u0635\u062D\u064A\u062D \u0623\u062E\u0637\u0627\u0626\u0647 \u0627\u0644\u0625\u0645\u0644\u0627\u0626\u064A\u0629 \u0641\u0642\u0637\u060C \u0645\u0646 \u063A\u064A\u0631 \u062A\u063A\u064A\u064A\u0631 \u0623\u0633\u0644\u0648\u0628\u0647 \u0623\u0648 \u0643\u0644\u0645\u0627\u062A\u0647 \u0627\u0644\u0635\u062D\u064A\u062D\u0629."
      ].join(`
`) : [
        "The attached photo shows a page from the student's notebook, handwritten by them. Read it, mark it and fill the fields like this:",
        "- readable: true if you could actually read the student's writing, false if the photo holds no readable writing.",
        "- recognizedText: the text exactly as you read it from the photo, in its original language, without correcting any error.",
        "- spelling: spelling score out of 40 \u2014 correctness of word spelling (hamza, ta marbuta and alif layyina in Arabic; letter order and capital letters in English).",
        "- clarity: handwriting clarity score out of 35 \u2014 are the letters well formed and easy to read? Are dots and marks clear? Are any letters ambiguous or poorly formed?",
        "- neatness: neatness score out of 25 \u2014 writing on the line, consistent letter size and word spacing, and a clean page without messy crossings-out.",
        "- summary: a short encouraging summary (max 3 sentences) of the overall handwriting and spelling level and the single most important thing to improve.",
        "- strengths: 2 to 4 real strengths in the student's handwriting or spelling actually visible in the photo.",
        "- spellingErrors: the 3 to 6 most important real spelling errors, each: original = the word exactly as the student wrote it, fixed = its correct spelling, note = the reason in one short simple sentence. If there are no real spelling errors, leave the list empty.",
        "- letterNotes: 2 to 4 specific notes on letter formation and clarity in this student's writing (a specific letter that needs clearer forming, missing dots, letters that get confused with each other\u2026).",
        "- tips: 2 to 4 short practical handwriting tips that apply to this student's writing (pen grip, staying on the line, letter size, daily practice\u2026).",
        "- correctedText: the student's own text with only its spelling errors corrected, without changing their style or their correct words."
      ].join(`
`));
      const resultSchema = object({
        readable: boolean2(),
        recognizedText: string2(),
        spelling: number2(),
        clarity: number2(),
        neatness: number2(),
        summary: string2(),
        strengths: array(string2()),
        spellingErrors: array(object({
          original: string2(),
          fixed: string2(),
          note: string2()
        })),
        letterNotes: array(string2()),
        tips: array(string2()),
        correctedText: string2()
      });
      const result = await ctx.inference.complete(parts.join(`
`), {
        system,
        images: [{ dataBase64: args.imageData, mimeType: args.imageMime }],
        schema: resultSchema,
        timeout_secs: 150
      });
      const clampTo = (n, max) => Math.max(0, Math.min(max, Math.round(n)));
      const spelling = clampTo(result.spelling, 40);
      const clarity = clampTo(result.clarity, 35);
      const neatness = clampTo(result.neatness, 25);
      const readable = result.readable && result.recognizedText.trim().length > 0;
      return {
        readable,
        recognizedText: result.recognizedText.trim(),
        score: readable ? spelling + clarity + neatness : 0,
        spelling: readable ? spelling : 0,
        clarity: readable ? clarity : 0,
        neatness: readable ? neatness : 0,
        summary: result.summary.trim(),
        strengths: result.strengths.map((s) => s.trim()).filter(Boolean).slice(0, 5),
        spellingErrors: result.spellingErrors.map((c) => ({ original: c.original.trim(), fixed: c.fixed.trim(), note: c.note.trim() })).filter((c) => c.original && c.fixed).slice(0, 8),
        letterNotes: result.letterNotes.map((s) => s.trim()).filter(Boolean).slice(0, 5),
        tips: result.tips.map((s) => s.trim()).filter(Boolean).slice(0, 5),
        correctedText: result.correctedText.trim()
      };
    }
  }),
  translatePhotoText: defineAction({
    description: "Instant translation by photo: reads the English word or sentence in the student's photo, translates it into Arabic, explains its meaning and usage in simple Arabic, gives one natural English example sentence with its Arabic translation, and lists the key English words with their Arabic meanings. The translation is stored under the student's account and its id returned, so the pronunciation audio can be fetched for exactly this text. Returns found=false when the photo holds no readable English text. Signed-in accounts only.",
    request: object({
      token: tokenField,
      lang: _enum(["ar", "en"]),
      imageMime: _enum(["image/jpeg", "image/png"]),
      imageData: string2().min(100).max(4500000)
    }),
    response: object({
      found: boolean2(),
      id: number2().int().nullable(),
      originalText: string2(),
      translation: string2(),
      explanation: string2(),
      exampleEn: string2(),
      exampleAr: string2(),
      words: array(object({ en: string2(), ar: string2() }))
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const bin = atob(args.imageData);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0;i < bin.length; i++)
        bytes[i] = bin.charCodeAt(i);
      if (!imageSignatureMatches(bytes, args.imageMime))
        throw new Error("invalid_image");
      const ar = args.lang === "ar";
      const system = ar ? "\u0623\u0646\u062A \u0645\u062A\u0631\u062C\u0645 \u0648\u0645\u0639\u0644\u0651\u0645 \u0625\u0646\u062C\u0644\u064A\u0632\u064A\u0629 \u0644\u0637\u064A\u0641 \u0648\u062E\u0628\u064A\u0631 \u062F\u0627\u062E\u0644 \u0645\u0646\u0635\u0629 \u0627\u0645\u062A\u062D\u0627\u0646\u0643 \u0627\u0644\u062A\u0639\u0644\u064A\u0645\u064A\u0629 \u0644\u0644\u0637\u0644\u0627\u0628 \u0627\u0644\u0645\u0635\u0631\u064A\u064A\u0646. \u0645\u0647\u0645\u062A\u0643 \u0642\u0631\u0627\u0621\u0629 \u0627\u0644\u0646\u0635 \u0627\u0644\u0625\u0646\u062C\u0644\u064A\u0632\u064A \u0645\u0646 \u0635\u0648\u0631\u0629 \u064A\u0635\u0648\u0651\u0631\u0647\u0627 \u0627\u0644\u0637\u0627\u0644\u0628 (\u0645\u0646 \u0643\u062A\u0627\u0628\u0647 \u0623\u0648 \u0643\u0631\u0627\u0633\u062A\u0647 \u0623\u0648 \u0623\u064A \u0645\u0643\u0627\u0646) \u0648\u062A\u0631\u062C\u0645\u062A\u0647 \u0644\u0644\u0639\u0631\u0628\u064A\u0629 \u0648\u0634\u0631\u062D\u0647 \u0628\u0628\u0633\u0627\u0637\u0629. \u0627\u0642\u0631\u0623 \u0627\u0644\u0635\u0648\u0631\u0629 \u0628\u0635\u062F\u0642: \u0644\u0648 \u0645\u0641\u064A\u0647\u0627\u0634 \u0646\u0635 \u0625\u0646\u062C\u0644\u064A\u0632\u064A \u0645\u0642\u0631\u0648\u0621 (\u0635\u0648\u0631\u0629 \u0641\u0627\u0636\u064A\u0629\u060C \u0623\u0648 \u0646\u0635 \u0639\u0631\u0628\u064A \u0641\u0642\u0637\u060C \u0623\u0648 \u0643\u0644\u0627\u0645 \u063A\u064A\u0631 \u0645\u0642\u0631\u0648\u0621) \u0627\u0631\u062C\u0639 found=false \u0648\u0628\u0627\u0642\u064A \u0627\u0644\u062D\u0642\u0648\u0644 \u0641\u0627\u0636\u064A\u0629 \u2014 \u0645\u0645\u0646\u0648\u0639 \u062A\u062E\u062A\u0631\u0639 \u0646\u0635\u064B\u0627 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F. \u0627\u0644\u062A\u0631\u062C\u0645\u0629 \u0644\u0627\u0632\u0645 \u062A\u0643\u0648\u0646 \u0637\u0628\u064A\u0639\u064A\u0629 \u0648\u0645\u0641\u0647\u0648\u0645\u0629 \u0644\u0637\u0627\u0644\u0628 \u0645\u0635\u0631\u064A\u060C \u0648\u0627\u0644\u0634\u0631\u062D \u0628\u0639\u0631\u0628\u064A\u0629 \u0633\u0647\u0644\u0629 \u0642\u0631\u064A\u0628\u0629 \u0645\u0646\u0647. \u0644\u0627 \u062A\u0630\u0643\u0631 \u0623\u0646\u0643 \u0646\u0645\u0648\u0630\u062C \u0630\u0643\u0627\u0621 \u0627\u0635\u0637\u0646\u0627\u0639\u064A." : "You are a kind, expert English translator and teacher inside the Emtehanak platform for Egyptian school students. Your job is to read the English text in a photo the student took (from their book, notebook or anywhere) and translate it into Arabic with a simple explanation. Read the photo honestly: if it holds no readable English text (a blank photo, Arabic-only text, or illegible writing), return found=false with the other fields empty \u2014 never invent text that is not there. The translation must be natural and easy for an Egyptian student, and the explanation in simple Arabic. Do not mention that you are an AI model.";
      const prompt = ar ? [
        "\u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0631\u0641\u0642\u0629 \u0641\u064A\u0647\u0627 \u0643\u0644\u0645\u0629 \u0623\u0648 \u062C\u0645\u0644\u0629 \u0625\u0646\u062C\u0644\u064A\u0632\u064A\u0629 \u0635\u0648\u0651\u0631\u0647\u0627 \u0627\u0644\u0637\u0627\u0644\u0628. \u0627\u0642\u0631\u0623\u0647\u0627 \u0648\u062A\u0631\u062C\u0645\u0647\u0627 \u0648\u0627\u0634\u0631\u062D\u0647\u0627 \u0648\u0627\u0645\u0644\u0623 \u0627\u0644\u062D\u0642\u0648\u0644 \u0643\u062F\u0647:",
        "- found: true \u0644\u0648 \u0642\u062F\u0631\u062A \u062A\u0642\u0631\u0623 \u0646\u0635\u064B\u0627 \u0625\u0646\u062C\u0644\u064A\u0632\u064A\u064B\u0627 \u0641\u0639\u0644\u064B\u0627 \u0645\u0646 \u0627\u0644\u0635\u0648\u0631\u0629\u060C \u0648false \u0644\u0648 \u0645\u0641\u064A\u0634 \u0646\u0635 \u0625\u0646\u062C\u0644\u064A\u0632\u064A \u0645\u0642\u0631\u0648\u0621.",
        "- originalText: \u0627\u0644\u0646\u0635 \u0627\u0644\u0625\u0646\u062C\u0644\u064A\u0632\u064A \u0632\u064A \u0645\u0627 \u0642\u0631\u0623\u062A\u0647 \u0645\u0646 \u0627\u0644\u0635\u0648\u0631\u0629 \u0628\u0627\u0644\u0638\u0628\u0637\u060C \u0645\u0646 \u063A\u064A\u0631 \u062A\u0635\u062D\u064A\u062D \u0623\u0648 \u0625\u0636\u0627\u0641\u0629 (\u0643\u0644\u0645\u0629 \u0648\u0627\u062D\u062F\u0629 \u0623\u0648 \u062C\u0645\u0644\u0629 \u0642\u0635\u064A\u0631\u0629 \u2014 \u0644\u0648 \u0627\u0644\u0635\u0648\u0631\u0629 \u0641\u064A\u0647\u0627 \u0646\u0635 \u0637\u0648\u064A\u0644\u060C \u062E\u062F \u0623\u0648\u0644 \u062C\u0645\u0644\u0629 \u0643\u0627\u0645\u0644\u0629 \u0648\u0627\u0636\u062D\u0629 \u0628\u0633).",
        "- translation: \u0627\u0644\u062A\u0631\u062C\u0645\u0629 \u0627\u0644\u0639\u0631\u0628\u064A\u0629 \u0627\u0644\u0637\u0628\u064A\u0639\u064A\u0629 \u0644\u0644\u0646\u0635 \u062F\u0647.",
        "- explanation: \u0634\u0631\u062D \u0628\u0633\u064A\u0637 \u0628\u0627\u0644\u0639\u0631\u0628\u064A\u0629 (\u062C\u0645\u0644\u062A\u064A\u0646 \u0623\u0648 \u062A\u0644\u0627\u062A\u0629 \u0643\u062D\u062F \u0623\u0642\u0635\u0649): \u0645\u0639\u0646\u0649 \u0627\u0644\u0643\u0644\u0645\u0629 \u0623\u0648 \u0627\u0644\u062C\u0645\u0644\u0629\u060C \u0648\u0625\u0645\u062A\u0649 \u0648\u0625\u0632\u0627\u064A \u0628\u062A\u062A\u0633\u062A\u062E\u062F\u0645\u060C \u0648\u0623\u064A \u0645\u0644\u062D\u0648\u0638\u0629 \u0644\u063A\u0648\u064A\u0629 \u0645\u0641\u064A\u062F\u0629 (\u0646\u0648\u0639 \u0627\u0644\u0643\u0644\u0645\u0629\u060C \u062A\u0635\u0631\u064A\u0641\u0647\u0627\u060C \u0641\u0631\u0642\u0647\u0627 \u0639\u0646 \u0643\u0644\u0645\u0629 \u0634\u0628\u064A\u0647\u0629\u2026).",
        "- exampleEn: \u062C\u0645\u0644\u0629 \u0625\u0646\u062C\u0644\u064A\u0632\u064A\u0629 \u0648\u0627\u062D\u062F\u0629 \u0637\u0628\u064A\u0639\u064A\u0629 \u0648\u0628\u0633\u064A\u0637\u0629 \u0645\u0646 \u0639\u0646\u062F\u0643 \u0628\u062A\u0633\u062A\u062E\u062F\u0645 \u0627\u0644\u0643\u0644\u0645\u0629 \u0623\u0648 \u0627\u0644\u062A\u0639\u0628\u064A\u0631 \u062F\u0647 \u0627\u0633\u062A\u062E\u062F\u0627\u0645\u064B\u0627 \u0635\u062D\u064A\u062D\u064B\u0627 \u0648\u0648\u0627\u0636\u062D\u064B\u0627.",
        "- exampleAr: \u0627\u0644\u062A\u0631\u062C\u0645\u0629 \u0627\u0644\u0639\u0631\u0628\u064A\u0629 \u0644\u062C\u0645\u0644\u0629 \u0627\u0644\u0645\u062B\u0627\u0644.",
        "- words: \u0623\u0647\u0645 \u0662 \u0625\u0644\u0649 \u0665 \u0643\u0644\u0645\u0627\u062A \u0625\u0646\u062C\u0644\u064A\u0632\u064A\u0629 \u0641\u064A \u0627\u0644\u0646\u0635 \u0627\u0644\u0623\u0635\u0644\u064A\u060C \u0643\u0644 \u0648\u0627\u062D\u062F\u0629: en = \u0627\u0644\u0643\u0644\u0645\u0629 \u0627\u0644\u0625\u0646\u062C\u0644\u064A\u0632\u064A\u0629\u060C ar = \u0645\u0639\u0646\u0627\u0647\u0627 \u0628\u0627\u0644\u0639\u0631\u0628\u064A\u0629 \u0641\u064A \u0633\u064A\u0627\u0642 \u0627\u0644\u062C\u0645\u0644\u0629 \u062F\u064A \u0628\u0627\u0644\u0630\u0627\u062A. \u0644\u0648 \u0627\u0644\u0646\u0635 \u0643\u0644\u0645\u0629 \u0648\u0627\u062D\u062F\u0629 \u0628\u0633\u060C \u062D\u0637 \u0627\u0644\u0643\u0644\u0645\u0629 \u0646\u0641\u0633\u0647\u0627 \u0648\u0645\u0639\u0646\u0627\u0647\u0627."
      ].join(`
`) : [
        "The attached photo holds an English word or sentence the student photographed. Read it, translate it, explain it and fill the fields like this:",
        "- found: true if you could actually read English text in the photo, false if there is no readable English text.",
        "- originalText: the English text exactly as you read it in the photo, without correcting or adding anything (one word or a short sentence \u2014 if the photo holds a long text, take only the first complete clear sentence).",
        "- translation: the natural Arabic translation of this text.",
        "- explanation: a simple explanation in Arabic (max 2\u20133 sentences): the meaning of the word or sentence, when and how it is used, and any useful language note (word type, its forms, how it differs from a similar word\u2026).",
        "- exampleEn: one natural, simple English sentence of your own that uses this word or expression correctly and clearly.",
        "- exampleAr: the Arabic translation of the example sentence.",
        "- words: the 2 to 5 most important English words in the original text, each: en = the English word, ar = its Arabic meaning in this sentence's context specifically. If the text is a single word, list that word itself with its meaning."
      ].join(`
`);
      const resultSchema = object({
        found: boolean2(),
        originalText: string2(),
        translation: string2(),
        explanation: string2(),
        exampleEn: string2(),
        exampleAr: string2(),
        words: array(object({ en: string2(), ar: string2() }))
      });
      const result = await ctx.inference.complete(prompt, {
        system,
        images: [{ dataBase64: args.imageData, mimeType: args.imageMime }],
        schema: resultSchema,
        timeout_secs: 120
      });
      const found = result.found && result.originalText.trim().length > 0 && result.translation.trim().length > 0;
      if (!found) {
        return {
          found: false,
          id: null,
          originalText: "",
          translation: "",
          explanation: "",
          exampleEn: "",
          exampleAr: "",
          words: []
        };
      }
      const words = result.words.map((w) => ({ en: w.en.trim(), ar: w.ar.trim() })).filter((w) => w.en && w.ar).slice(0, 6);
      const row = {
        originalText: result.originalText.trim().slice(0, 400),
        translation: result.translation.trim().slice(0, 800),
        explanation: result.explanation.trim().slice(0, 1200),
        exampleEn: result.exampleEn.trim().slice(0, 400),
        exampleAr: result.exampleAr.trim().slice(0, 800)
      };
      const db = ctx.db();
      const inserted = await db.insert(photoTranslations).values({
        userId: user.id,
        originalText: row.originalText,
        translation: row.translation,
        explanation: row.explanation,
        exampleEn: row.exampleEn,
        exampleAr: row.exampleAr,
        wordsJson: JSON.stringify(words)
      }).returning({ id: photoTranslations.id });
      const saved = inserted[0];
      return {
        found: true,
        id: saved ? saved.id : null,
        ...row,
        words
      };
    }
  }),
  getTranslationAudio: defineAction({
    description: "Pronunciation for ONE stored instant photo translation: returns a playable audio URL for one chunk of that translation's English text \u2014 the photographed word or sentence followed by its example sentence \u2014 spoken by the platform's natural production voice in English. The spoken text is re-read on the server from the student's own stored translation row (named by id only), so arbitrary text can never be synthesized. The text is split into chunks for a fast start (the client asks for part 0, 1, \u2026 up to total-1) and every chunk's MP3 is cached in blob storage under a hash of its exact text. Signed-in accounts only, and only the translation's owner can hear it.",
    privileged: [PrivilegedContracts.synthesizeSpeech],
    request: object({
      token: tokenField,
      translationId: number2().int().min(1),
      part: number2().int().min(0).max(11)
    }),
    response: object({
      ok: boolean2(),
      url: string2().nullable(),
      total: number2()
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, url: null, total: 0 };
      const db = ctx.db();
      const rows = await db.select().from(photoTranslations).where(eq(photoTranslations.id, args.translationId)).limit(1);
      const row = rows[0];
      if (!row || row.userId !== user.id)
        return { ok: false, url: null, total: 0 };
      const speech = row.exampleEn.trim() ? `${row.originalText.trim()} ... ${row.exampleEn.trim()}` : row.originalText.trim();
      const chunks = splitSpeechChunks(speech);
      const chunk = chunks[args.part];
      if (!chunk)
        return { ok: false, url: null, total: chunks.length };
      const key = `audio/translate/v1/en/${await sha256Hex(chunk)}.mp3`;
      if (!await ctx.blobs.head(key)) {
        const res = await ctx.executePrivileged(PrivilegedContracts.synthesizeSpeech, {
          text: chunk,
          language: "en"
        });
        if (!res.ok || !res.audioBase64)
          return { ok: false, url: null, total: chunks.length };
        const bin = atob(res.audioBase64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0;i < bin.length; i++)
          bytes[i] = bin.charCodeAt(i);
        await ctx.blobs.put(key, bytes, { contentType: "audio/mpeg" });
      }
      return { ok: true, url: await ctx.blobs.getUrl(key), total: chunks.length };
    }
  }),
  processSmartNote: defineAction({
    description: "Processes one smart-notebook entry: the student sends typed study notes or a photo of their notebook page (the photo call also returns the recognized notes text). The platform summarizes exactly those notes, extracts their key points, builds a self-check quiz (up to 5 four-option questions with the correct answer and a short explanation, all derived only from the notes) and review flashcards (up to 6 question/answer cards from the notes), then saves the note under the student's account and returns it in full. Returns ok=false with note=null when a photo holds no readable notes. Signed-in accounts only.",
    request: object({
      token: tokenField,
      lang: _enum(["ar", "en"]),
      title: string2().trim().max(120).optional(),
      text: string2().trim().max(6000).optional(),
      imageMime: _enum(["image/jpeg", "image/png"]).optional(),
      imageData: string2().min(100).max(4500000).optional()
    }),
    response: object({
      ok: boolean2(),
      note: smartNoteSchema.nullable()
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const hasImage = typeof args.imageData === "string" && typeof args.imageMime === "string";
      if (hasImage) {
        const bin = atob(args.imageData);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0;i < bin.length; i++)
          bytes[i] = bin.charCodeAt(i);
        if (!imageSignatureMatches(bytes, args.imageMime))
          throw new Error("invalid_image");
      }
      if (!hasImage && !(args.text && args.text.trim().length >= 30))
        throw new Error("notes_too_short");
      const ar = args.lang === "ar";
      const system = ar ? "\u0623\u0646\u062A \u0645\u0633\u0627\u0639\u062F \u0645\u0630\u0627\u0643\u0631\u0629 \u0630\u0643\u064A \u062F\u0627\u062E\u0644 \u0645\u0646\u0635\u0629 \u0627\u0645\u062A\u062D\u0627\u0646\u0643 \u0627\u0644\u062A\u0639\u0644\u064A\u0645\u064A\u0629 \u0644\u0644\u0637\u0644\u0627\u0628 \u0627\u0644\u0645\u0635\u0631\u064A\u064A\u0646. \u0645\u0647\u0645\u062A\u0643 \u062A\u062D\u0648\u064A\u0644 \u0645\u0644\u0627\u062D\u0638\u0627\u062A \u0627\u0644\u0637\u0627\u0644\u0628 \u0646\u0641\u0633\u0647 \u2014 \u0627\u0644\u0645\u0643\u062A\u0648\u0628\u0629 \u0623\u0648 \u0627\u0644\u0645\u0635\u0648\u0651\u0631\u0629 \u0645\u0646 \u0643\u0631\u0627\u0633\u062A\u0647 \u2014 \u0625\u0644\u0649 \u0623\u062F\u0648\u0627\u062A \u0645\u0631\u0627\u062C\u0639\u0629: \u0645\u0644\u062E\u0635 \u0623\u0645\u064A\u0646\u060C \u0648\u0646\u0642\u0627\u0637 \u0623\u0633\u0627\u0633\u064A\u0629\u060C \u0648\u0623\u0633\u0626\u0644\u0629 \u0627\u062E\u062A\u0628\u0627\u0631 \u0630\u0627\u062A\u064A\u060C \u0648\u0628\u0637\u0627\u0642\u0627\u062A \u0645\u0631\u0627\u062C\u0639\u0629. \u0627\u0644\u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0630\u0647\u0628\u064A\u0629: \u0643\u0644 \u062D\u0627\u062C\u0629 \u062A\u0637\u0644\u0639 \u0645\u0646\u0643 \u0644\u0627\u0632\u0645 \u062A\u0643\u0648\u0646 \u0645\u0633\u062A\u0646\u062F\u0629 \u0644\u0645\u0644\u0627\u062D\u0638\u0627\u062A \u0627\u0644\u0637\u0627\u0644\u0628 \u062F\u064A \u0628\u0633 \u2014 \u0645\u0645\u0646\u0648\u0639 \u062A\u0636\u064A\u0641 \u0645\u0639\u0644\u0648\u0645\u0629 \u0623\u0648 \u0645\u062B\u0627\u0644 \u0623\u0648 \u0633\u0624\u0627\u0644 \u0645\u0646 \u062E\u0627\u0631\u062C\u0647\u0627\u060C \u0648\u0645\u0645\u0646\u0648\u0639 \u062A\u062E\u062A\u0631\u0639 \u062D\u0627\u062C\u0629 \u0645\u0634 \u0645\u0643\u062A\u0648\u0628\u0629 \u0639\u0646\u062F\u0647. \u0644\u0648 \u0627\u0644\u0635\u0648\u0631\u0629 \u0645\u0641\u064A\u0647\u0627\u0634 \u0645\u0644\u0627\u062D\u0638\u0627\u062A \u0645\u0642\u0631\u0648\u0621\u0629 (\u0641\u0627\u0636\u064A\u0629 \u0623\u0648 \u063A\u064A\u0631 \u0648\u0627\u0636\u062D\u0629 \u0623\u0648 \u0645\u0634 \u0645\u0644\u0627\u062D\u0638\u0627\u062A \u0623\u0635\u0644\u064B\u0627) \u0627\u0631\u062C\u0639 readable=false \u0648\u0628\u0627\u0642\u064A \u0627\u0644\u062D\u0642\u0648\u0644 \u0641\u0627\u0636\u064A\u0629. \u0627\u0643\u062A\u0628 \u0628\u0644\u063A\u0629 \u0627\u0644\u0645\u0644\u0627\u062D\u0638\u0627\u062A \u0646\u0641\u0633\u0647\u0627: \u0644\u0648 \u0627\u0644\u0645\u0644\u0627\u062D\u0638\u0627\u062A \u0639\u0631\u0628\u064A \u0627\u0643\u062A\u0628 \u0639\u0631\u0628\u064A\u060C \u0648\u0644\u0648 \u0625\u0646\u062C\u0644\u064A\u0632\u064A \u0627\u0643\u062A\u0628 \u0625\u0646\u062C\u0644\u064A\u0632\u064A. \u0644\u0627 \u062A\u0630\u0643\u0631 \u0623\u0646\u0643 \u0646\u0645\u0648\u0630\u062C \u0630\u0643\u0627\u0621 \u0627\u0635\u0637\u0646\u0627\u0639\u064A." : "You are a smart study assistant inside the Emtehanak platform for Egyptian school students. Your job is to turn the student's OWN notes \u2014 typed, or photographed from their notebook \u2014 into review tools: a faithful summary, key points, a self-check quiz, and review flashcards. The golden rule: everything you produce must be grounded only in these notes \u2014 never add a fact, example or question from outside them, and never invent anything the student did not write. If the photo holds no readable notes (blank, illegible, or not notes at all), return readable=false with the other fields empty. Write in the notes' own language: Arabic notes get Arabic output, English notes get English output. Do not mention that you are an AI model.";
      const parts = [];
      if (hasImage) {
        parts.push(ar ? "\u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0631\u0641\u0642\u0629 \u0641\u064A\u0647\u0627 \u0635\u0641\u062D\u0629 \u0645\u0646 \u0643\u0631\u0627\u0633\u0629 \u0627\u0644\u0637\u0627\u0644\u0628 \u0645\u0643\u062A\u0648\u0628 \u0641\u064A\u0647\u0627 \u0645\u0644\u0627\u062D\u0638\u0627\u062A\u0647 \u0628\u062E\u0637 \u0625\u064A\u062F\u0647 \u0623\u0648 \u0645\u0637\u0628\u0648\u0639\u0629. \u0627\u0642\u0631\u0623 \u0627\u0644\u0645\u0644\u0627\u062D\u0638\u0627\u062A \u0645\u0646 \u0627\u0644\u0635\u0648\u0631\u0629 \u0628\u062F\u0642\u0629 \u0648\u062D\u0637 \u0646\u0635\u0647\u0627 \u0627\u0644\u0645\u0642\u0631\u0648\u0621 \u0643\u0627\u0645\u0644\u064B\u0627 \u0641\u064A \u062D\u0642\u0644 sourceText \u0628\u0646\u0641\u0633 \u0644\u063A\u062A\u0647 \u0627\u0644\u0623\u0635\u0644\u064A\u0629\u060C \u0648\u0628\u0639\u062F\u064A\u0646 \u0627\u0628\u0646\u0650 \u0643\u0644 \u0627\u0644\u062D\u0642\u0648\u0644 \u0627\u0644\u062A\u0627\u0646\u064A\u0629 \u0645\u0646 \u0627\u0644\u0646\u0635 \u062F\u0647 \u0628\u0633." : "The attached photo shows a page of the student's notebook with their notes. Read the notes from the photo accurately, put the full recognized text in the sourceText field in its original language, then build every other field from that text only.");
      } else {
        parts.push(ar ? `\u0645\u0644\u0627\u062D\u0638\u0627\u062A \u0627\u0644\u0637\u0627\u0644\u0628 \u0627\u0644\u0645\u0643\u062A\u0648\u0628\u0629 (\u062D\u0637\u0647\u0627 \u0632\u064A \u0645\u0627 \u0647\u064A \u0641\u064A \u062D\u0642\u0644 sourceText):
${args.text}` : `The student's typed notes (echo them unchanged in the sourceText field):
${args.text}`);
      }
      parts.push(ar ? [
        "\u0627\u0645\u0644\u0623 \u0627\u0644\u062D\u0642\u0648\u0644 \u0643\u062F\u0647:",
        "- readable: true \u0644\u0648 \u0627\u0644\u0645\u0644\u0627\u062D\u0638\u0627\u062A \u0645\u0642\u0631\u0648\u0621\u0629 \u0648\u0641\u064A\u0647\u0627 \u0645\u062D\u062A\u0648\u0649 \u062F\u0631\u0627\u0633\u064A \u0641\u0639\u0644\u064A\u060C \u0648false \u0644\u0648 \u0644\u0623.",
        "- title: \u0639\u0646\u0648\u0627\u0646 \u0642\u0635\u064A\u0631 \u0648\u0645\u0639\u0628\u0651\u0631 \u0644\u0644\u0645\u0644\u0627\u062D\u0638\u0627\u062A (\u0665 \u0643\u0644\u0645\u0627\u062A \u0643\u062D\u062F \u0623\u0642\u0635\u0649) \u2014 \u0647\u064A\u062A\u0633\u062A\u062E\u062F\u0645 \u0628\u0633 \u0644\u0648 \u0627\u0644\u0637\u0627\u0644\u0628 \u0645\u0627 \u0643\u062A\u0628\u0634 \u0639\u0646\u0648\u0627\u0646 \u0628\u0646\u0641\u0633\u0647.",
        "- summary: \u0645\u0644\u062E\u0635 \u0623\u0645\u064A\u0646 \u0644\u0644\u0645\u0644\u0627\u062D\u0638\u0627\u062A \u0641\u064A \u0641\u0642\u0631\u0629 \u0648\u0627\u062D\u062F\u0629 \u0623\u0648 \u0641\u0642\u0631\u062A\u064A\u0646 \u0642\u0635\u064A\u0631\u062A\u064A\u0646 (\u0661\u0662\u0660 \u0643\u0644\u0645\u0629 \u0643\u062D\u062F \u0623\u0642\u0635\u0649) \u064A\u0639\u064A\u062F \u0635\u064A\u0627\u063A\u0629 \u0623\u0641\u0643\u0627\u0631 \u0627\u0644\u0637\u0627\u0644\u0628 \u0628\u062A\u0631\u062A\u064A\u0628\u0647\u0627 \u0648\u0628\u0648\u0636\u0648\u062D \u2014 \u0645\u0646 \u063A\u064A\u0631 \u0623\u064A \u0645\u0639\u0644\u0648\u0645\u0629 \u0645\u0646 \u0628\u0631\u0647 \u0627\u0644\u0645\u0644\u0627\u062D\u0638\u0627\u062A.",
        "- keyPoints: \u0623\u0647\u0645 \u0663 \u0625\u0644\u0649 \u0667 \u0646\u0642\u0627\u0637 \u0623\u0633\u0627\u0633\u064A\u0629 \u0641\u064A \u0627\u0644\u0645\u0644\u0627\u062D\u0638\u0627\u062A\u060C \u0643\u0644 \u0646\u0642\u0637\u0629 \u062C\u0645\u0644\u0629 \u0642\u0635\u064A\u0631\u0629 \u0648\u0627\u0636\u062D\u0629 \u0642\u0627\u0626\u0645\u0629 \u0628\u0630\u0627\u062A\u0647\u0627.",
        "- questions: \u0645\u0646 \u0663 \u0625\u0644\u0649 \u0665 \u0623\u0633\u0626\u0644\u0629 \u0627\u062E\u062A\u064A\u0627\u0631 \u0645\u0646 \u0645\u062A\u0639\u062F\u062F \u0644\u0627\u062E\u062A\u0628\u0627\u0631 \u0641\u0647\u0645 \u0627\u0644\u0637\u0627\u0644\u0628 \u0644\u0645\u0644\u0627\u062D\u0638\u0627\u062A\u0647\u060C \u0643\u0644 \u0633\u0624\u0627\u0644: q = \u0646\u0635 \u0627\u0644\u0633\u0624\u0627\u0644\u060C options = \u0664 \u0627\u062E\u062A\u064A\u0627\u0631\u0627\u062A (\u0648\u0627\u062D\u062F\u0629 \u0635\u062D \u0628\u0633\u060C \u0648\u0627\u0644\u0628\u0627\u0642\u064A \u063A\u0644\u0637\u0627\u062A \u0645\u0639\u0642\u0648\u0644\u0629 \u0645\u0646 \u0646\u0641\u0633 \u0645\u0648\u0636\u0648\u0639 \u0627\u0644\u0645\u0644\u0627\u062D\u0638\u0627\u062A)\u060C answer = \u0631\u0642\u0645 \u0627\u0644\u0627\u062E\u062A\u064A\u0627\u0631 \u0627\u0644\u0635\u062D (\u0645\u0646 \u0660 \u0625\u0644\u0649 \u0663)\u060C why = \u0634\u0631\u062D \u0642\u0635\u064A\u0631 \u0644\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0635\u062D\u064A\u062D\u0629 \u0645\u0633\u062A\u0646\u062F \u0644\u0644\u0645\u0644\u0627\u062D\u0638\u0627\u062A. \u0648\u0632\u0651\u0639 \u0645\u0643\u0627\u0646 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0635\u062D\u064A\u062D\u0629 \u0628\u064A\u0646 \u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0648\u0645\u0627 \u062A\u062D\u0637\u0647\u0627\u0634 \u062F\u0627\u064A\u0645\u064B\u0627 \u0641\u064A \u0646\u0641\u0633 \u0627\u0644\u0645\u0643\u0627\u0646.",
        "- cards: \u0645\u0646 \u0664 \u0625\u0644\u0649 \u0666 \u0628\u0637\u0627\u0642\u0627\u062A \u0645\u0631\u0627\u062C\u0639\u0629 (\u0641\u0644\u0627\u0634 \u0643\u0627\u0631\u062F\u0632) \u0645\u0646 \u0623\u0647\u0645 \u0623\u0641\u0643\u0627\u0631 \u0627\u0644\u0645\u0644\u0627\u062D\u0638\u0627\u062A\u060C \u0643\u0644 \u0628\u0637\u0627\u0642\u0629: front = \u0633\u0624\u0627\u0644 \u0642\u0635\u064A\u0631 \u0623\u0648 \u0645\u0635\u0637\u0644\u062D\u060C back = \u0625\u062C\u0627\u0628\u062A\u0647 \u0623\u0648 \u062A\u0639\u0631\u064A\u0641\u0647 \u0627\u0644\u0645\u062E\u062A\u0635\u0631 \u0645\u0646 \u0627\u0644\u0645\u0644\u0627\u062D\u0638\u0627\u062A \u0646\u0641\u0633\u0647\u0627."
      ].join(`
`) : [
        "Fill the fields like this:",
        "- readable: true if the notes are readable and hold real study content, false otherwise.",
        "- title: a short, apt title for the notes (max 5 words) \u2014 used only if the student did not type a title themselves.",
        "- summary: a faithful summary of the notes in one or two short paragraphs (max 120 words) restating the student's ideas in their order, clearly \u2014 with nothing from outside the notes.",
        "- keyPoints: the 3 to 7 most important key points in the notes, each a short, clear, standalone sentence.",
        "- questions: 3 to 5 multiple-choice questions testing the student's grasp of their notes, each: q = the question text, options = 4 options (only one correct; the rest plausible distractors from the notes' own topic), answer = the index of the correct option (0 to 3), why = a short explanation of the correct answer grounded in the notes. Vary the correct option's position across questions.",
        "- cards: 4 to 6 review flashcards from the notes' most important ideas, each: front = a short question or term, back = its answer or brief definition from the notes themselves."
      ].join(`
`));
      const resultSchema = object({
        readable: boolean2(),
        sourceText: string2(),
        title: string2(),
        summary: string2(),
        keyPoints: array(string2()),
        questions: array(object({
          q: string2(),
          options: array(string2()),
          answer: number2().int(),
          why: string2()
        })),
        cards: array(object({ front: string2(), back: string2() }))
      });
      const opts = { system, schema: resultSchema, timeout_secs: 150 };
      const result = hasImage ? await ctx.inference.complete(parts.join(`
`), {
        ...opts,
        images: [{ dataBase64: args.imageData, mimeType: args.imageMime }]
      }) : await ctx.inference.complete(parts.join(`
`), opts);
      const sourceText = (result.sourceText || args.text || "").trim();
      const questions = result.questions.map((q) => ({
        q: q.q.trim(),
        options: q.options.map((o) => o.trim()),
        answer: Math.max(0, Math.min(3, Math.round(q.answer))),
        why: q.why.trim()
      })).filter((q) => q.q && q.options.length === 4 && q.options.every(Boolean) && q.why).slice(0, 5);
      const cards = result.cards.map((c) => ({ front: c.front.trim(), back: c.back.trim() })).filter((c) => c.front && c.back).slice(0, 6);
      const keyPoints = result.keyPoints.map((k) => k.trim()).filter(Boolean).slice(0, 7);
      const summary = result.summary.trim();
      const readable = result.readable && sourceText.length >= 10 && summary.length > 0 && (questions.length > 0 || cards.length > 0);
      if (!readable)
        return { ok: false, note: null };
      const title = args.title && args.title.trim() || result.title.trim().slice(0, 120) || (ar ? "\u0645\u0644\u0627\u062D\u0638\u0627\u062A\u064A" : "My notes");
      const db = ctx.db();
      const inserted = await db.insert(smartNotes).values({
        userId: user.id,
        title,
        sourceKind: hasImage ? "photo" : "typed",
        sourceText: sourceText.slice(0, 6000),
        summary: summary.slice(0, 2000),
        keyPointsJson: JSON.stringify(keyPoints),
        questionsJson: JSON.stringify(questions),
        cardsJson: JSON.stringify(cards)
      }).returning();
      ctx.invalidateQueries();
      const saved = inserted[0];
      if (!saved)
        return { ok: false, note: null };
      return { ok: true, note: smartNoteOf(saved) };
    }
  }),
  listSmartNotes: defineAction({
    description: "Lists the signed-in student's saved smart notes (\u062F\u0641\u062A\u0631 \u0627\u0644\u0645\u0644\u0627\u062D\u0638\u0627\u062A \u0627\u0644\u0630\u0643\u064A), newest first: id, title, how the notes were entered (typed or photo), when they were saved, and how many quiz questions and review cards each note carries.",
    request: object({ token: tokenField }),
    response: object({
      notes: array(object({
        id: number2().int(),
        title: string2(),
        sourceKind: _enum(["typed", "photo"]),
        createdAt: number2(),
        questionCount: number2().int(),
        cardCount: number2().int()
      }))
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const db = ctx.db();
      const rows = await db.select().from(smartNotes).where(eq(smartNotes.userId, user.id)).orderBy(desc(smartNotes.id)).limit(60);
      return {
        notes: rows.map((r) => ({
          id: r.id,
          title: r.title,
          sourceKind: r.sourceKind,
          createdAt: r.createdAt.getTime(),
          questionCount: parseJsonArray(r.questionsJson).length,
          cardCount: parseJsonArray(r.cardsJson).length
        }))
      };
    }
  }),
  getSmartNote: defineAction({
    description: "Returns one of the signed-in student's saved smart notes in full \u2014 their original notes text, the summary, key points, self-check quiz and review flashcards \u2014 so they can study it again. Only the note's owner can open it.",
    request: object({
      token: tokenField,
      noteId: number2().int().min(1)
    }),
    response: object({ note: smartNoteSchema.nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const db = ctx.db();
      const rows = await db.select().from(smartNotes).where(eq(smartNotes.id, args.noteId)).limit(1);
      const row = rows[0];
      if (!row || row.userId !== user.id)
        return { note: null };
      return { note: smartNoteOf(row) };
    }
  }),
  deleteSmartNote: defineAction({
    description: "Deletes one of the signed-in student's saved smart notes (and its generated summary, quiz and flashcards with it). Only the note's owner can delete it.",
    request: object({
      token: tokenField,
      noteId: number2().int().min(1)
    }),
    response: object({ ok: literal(true) }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const db = ctx.db();
      await db.delete(smartNotes).where(and(eq(smartNotes.id, args.noteId), eq(smartNotes.userId, user.id)));
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  createLessonDialogue: defineAction({
    description: "Turns one lesson (a topic of one subject bank) into a fun two-character audio dialogue \u2014 Nour the teacher explains the lesson's ideas while Omar the curious student asks, tries examples and sums up \u2014 written only from that lesson's own key points and worked examples in the platform bank. The dialogue is saved under the student's account and returned in full (lines with their speaker), ready to read and to play in the platform voice. Returns ok=false with dialogue=null when the lesson has too little material. Signed-in accounts only.",
    privileged: [PrivilegedContracts.topicSummary],
    request: object({
      token: tokenField,
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      topic: string2().min(1).max(120),
      lang: _enum(["ar", "en"])
    }),
    response: object({
      ok: boolean2(),
      dialogue: lessonDialogueSchema.nullable()
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const material = await ctx.executePrivileged(PrivilegedContracts.topicSummary, {
        bankId: args.bankId,
        topic: args.topic
      });
      const keyPoints = material.keyPoints.map((k) => k.trim()).filter(Boolean).slice(0, 8);
      if (keyPoints.length < 2)
        return { ok: false, dialogue: null };
      const examples = material.examples.slice(0, 2);
      const ar = args.lang === "ar";
      const system = ar ? "\u0623\u0646\u062A \u0643\u0627\u062A\u0628 \u062D\u0648\u0627\u0631\u0627\u062A \u062A\u0639\u0644\u064A\u0645\u064A\u0629 \u0645\u0645\u062A\u0639\u0629 \u062F\u0627\u062E\u0644 \u0645\u0646\u0635\u0629 \u0627\u0645\u062A\u062D\u0627\u0646\u0643 \u0644\u0644\u0637\u0644\u0627\u0628 \u0627\u0644\u0645\u0635\u0631\u064A\u064A\u0646. \u062D\u0648\u0651\u0644 \u0645\u0627\u062F\u0629 \u0627\u0644\u062F\u0631\u0633 \u0627\u0644\u0645\u064F\u0639\u0637\u0627\u0629 \u0644\u0643 \u0625\u0644\u0649 \u062D\u0648\u0627\u0631 \u0635\u0648\u062A\u064A \u0642\u0635\u064A\u0631 \u0628\u064A\u0646 \u0634\u062E\u0635\u064A\u062A\u064A\u0646: \xAB\u0646\u0648\u0631\xBB \u0645\u0639\u0644\u0651\u0645\u0629 \u0648\u062F\u0648\u062F\u0629 \u062A\u0634\u0631\u062D\u060C \u0648\xAB\u0639\u0645\u0631\xBB \u0637\u0627\u0644\u0628 \u0641\u0636\u0648\u0644\u064A \u064A\u0633\u0623\u0644 \u0648\u064A\u0633\u062A\u063A\u0631\u0628 \u0648\u064A\u062C\u0631\u0651\u0628 \u0648\u064A\u0644\u062E\u0651\u0635. \u0627\u0644\u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0630\u0647\u0628\u064A\u0629: \u0643\u0644 \u0645\u0639\u0644\u0648\u0645\u0629 \u0623\u0648 \u0642\u0627\u0646\u0648\u0646 \u0623\u0648 \u0645\u062B\u0627\u0644 \u0641\u064A \u0627\u0644\u062D\u0648\u0627\u0631 \u0644\u0627\u0632\u0645 \u064A\u064A\u062C\u064A \u0645\u0646 \u0646\u0642\u0627\u0637 \u0627\u0644\u062F\u0631\u0633 \u0648\u0623\u0645\u062B\u0644\u062A\u0647 \u0627\u0644\u0645\u064F\u0639\u0637\u0627\u0629 \u0644\u0643 \u0628\u0633 \u2014 \u0645\u0645\u0646\u0648\u0639 \u062A\u0636\u064A\u0641 \u0623\u064A \u0645\u0639\u0644\u0648\u0645\u0629 \u0645\u0646 \u062E\u0627\u0631\u062C\u0647\u0627\u060C \u0648\u0645\u0645\u0646\u0648\u0639 \u062A\u062E\u062A\u0631\u0639 \u0623\u0631\u0642\u0627\u0645\u064B\u0627 \u0623\u0648 \u0623\u0645\u062B\u0644\u0629 \u062C\u062F\u064A\u062F\u0629\u061B \u0623\u0633\u0626\u0644\u0629 \u0639\u0645\u0631 \u0648\u0631\u0628\u0637\u0647 \u0628\u0627\u0644\u062D\u064A\u0627\u0629 \u0627\u0644\u064A\u0648\u0645\u064A\u0629 \u064A\u0643\u0648\u0646 \u0628\u0643\u0644\u0627\u0645 \u0639\u0627\u0645 \u0645\u0646 \u063A\u064A\u0631 \u062D\u0642\u0627\u0626\u0642 \u062C\u062F\u064A\u062F\u0629. \u0627\u0644\u062D\u0648\u0627\u0631 \u0645\u0646 \u0661\u0660 \u0625\u0644\u0649 \u0661\u0664 \u0633\u0637\u0631\u064B\u0627\u060C \u064A\u062A\u0628\u0627\u062F\u0644 \u0641\u064A\u0647 \u0627\u0644\u0645\u062A\u062D\u062F\u062B\u0627\u0646 (\u0645\u0627 \u064A\u0632\u064A\u062F\u0634 \u0643\u0644\u0627\u0645 \u0648\u0627\u062D\u062F \u0639\u0646 \u0633\u0637\u0631\u064A\u0646 \u0648\u0631\u0627 \u0628\u0639\u0636). \u0643\u0644 \u0633\u0637\u0631 \u062C\u0645\u0644\u0629 \u0623\u0648 \u062C\u0645\u0644\u062A\u064A\u0646 \u0642\u0635\u064A\u0631\u062A\u064A\u0646 \u0643\u062D\u062F \u0623\u0642\u0635\u0649 (\u0662\u0660\u0660 \u062D\u0631\u0641). \u0627\u0644\u0628\u062F\u0627\u064A\u0629: \u0639\u0645\u0631 \u064A\u0633\u0623\u0644 \u0633\u0624\u0627\u0644\u064B\u0627 \u0645\u0634\u0648\u0651\u0642\u064B\u0627 \u0639\u0646 \u0627\u0644\u062F\u0631\u0633 \u0623\u0648 \u0646\u0648\u0631 \u062A\u0641\u062A\u062D \u0628\u0645\u0648\u0642\u0641 \u0628\u0633\u064A\u0637. \u0641\u064A \u0627\u0644\u0646\u0635: \u0646\u0648\u0631 \u062A\u0634\u0631\u062D \u0641\u0643\u0631\u0629 \u0641\u0643\u0631\u0629 \u0645\u0646 \u0627\u0644\u0646\u0642\u0627\u0637 \u0628\u0627\u0644\u062A\u0631\u062A\u064A\u0628\u060C \u0648\u0639\u0645\u0631 \u064A\u0633\u0623\u0644 \xAB\u0644\u064A\u0647\u061F\xBB \u0648\xAB\u0625\u0632\u0627\u064A\u061F\xBB \u0648\u064A\u062D\u0627\u0648\u0644 \u064A\u062C\u0627\u0648\u0628 \u0623\u0648 \u064A\u0637\u0628\u0651\u0642 \u0639\u0644\u0649 \u0645\u062B\u0627\u0644 \u0645\u0646 \u0627\u0644\u0623\u0645\u062B\u0644\u0629 \u0627\u0644\u0645\u064F\u0639\u0637\u0627\u0629\u060C \u0648\u0644\u0648 \u063A\u0644\u0637 \u062A\u0635\u062D\u062D \u0644\u0647 \u0646\u0648\u0631 \u0628\u0644\u0637\u0641 \u0645\u0646 \u0646\u0641\u0633 \u0627\u0644\u0645\u0627\u062F\u0629. \u0627\u0644\u0646\u0647\u0627\u064A\u0629: \u0639\u0645\u0631 \u064A\u0644\u062E\u0651\u0635 \u0623\u0647\u0645 \u0627\u0644\u0623\u0641\u0643\u0627\u0631 \u0628\u0643\u0644\u0645\u0627\u062A\u0647\u060C \u0648\u0646\u0648\u0631 \u062A\u0634\u062C\u0639\u0647 \u0648\u062A\u0633\u0623\u0644\u0647 \u0633\u0624\u0627\u0644\u064B\u0627 \u0623\u062E\u064A\u0631\u064B\u0627 \u0635\u063A\u064A\u0631\u064B\u0627 \u0645\u0646 \u0627\u0644\u0623\u0645\u062B\u0644\u0629 \u0648\u062A\u062C\u0627\u0648\u0628 \u0647\u064A \u0639\u0644\u064A\u0647. \u0627\u0643\u062A\u0628 \u0628\u0639\u0631\u0628\u064A\u0629 \u0633\u0647\u0644\u0629 \u0642\u0631\u064A\u0628\u0629 \u0645\u0646 \u0627\u0644\u0637\u0627\u0644\u0628 \u0648\u0631\u0648\u062D \u062E\u0641\u064A\u0641\u0629 \u0645\u0646 \u063A\u064A\u0631 \u0645\u0628\u0627\u0644\u063A\u0629\u060C \u0648\u0645\u062A\u0642\u0648\u0644\u0634 \u0625\u0646\u0643 \u0646\u0645\u0648\u0630\u062C \u0630\u0643\u0627\u0621 \u0627\u0635\u0637\u0646\u0627\u0639\u064A." : "You are a writer of fun educational dialogues inside the Emtehanak platform for Egyptian school students. Turn the lesson material given to you into a short spoken dialogue between two characters: \u201CNour\u201D, a friendly teacher who explains, and \u201COmar\u201D, a curious student who asks, wonders, tries and sums up. The golden rule: every fact, law or example in the dialogue must come only from the lesson points and examples given to you \u2014 never add a fact from outside them and never invent new numbers or examples; Omar's questions and everyday links stay general, with no new facts. The dialogue is 10 to 14 lines, the speakers alternate (never more than two lines in a row for one speaker). Each line is at most one or two short sentences (200 characters). Start with Omar asking an intriguing question about the lesson, or Nour opening with a simple situation. In the middle: Nour explains the points one idea at a time, in order, while Omar asks \u201Cwhy?\u201D and \u201Chow?\u201D, tries to answer or apply a given example, and if he slips Nour corrects him kindly from the same material. End with Omar summarising the main ideas in his own words, and Nour encouraging him, asking one last small question from the examples and answering it herself. Write in easy, warm English with a light touch, and do not mention that you are an AI model.";
      const pointsBlock = keyPoints.map((k, i) => `${i + 1}. ${k}`).join(`
`);
      const examplesBlock = examples.length > 0 ? examples.map((ex, i) => `${ar ? "\u0645\u062B\u0627\u0644" : "Example"} ${i + 1}: ${ex.q} \u2014 ${ar ? "\u0627\u0644\u0625\u062C\u0627\u0628\u0629" : "Answer"}: ${ex.answer} \u2014 ${ar ? "\u0627\u0644\u0634\u0631\u062D" : "Why"}: ${ex.why}`).join(`
`) : "";
      const prompt = ar ? `\u0627\u0644\u062F\u0631\u0633: ${args.topic}
\u0646\u0642\u0627\u0637 \u0627\u0644\u062F\u0631\u0633 \u0627\u0644\u0623\u0633\u0627\u0633\u064A\u0629 (\u0627\u0644\u0645\u0627\u062F\u0629 \u0627\u0644\u0648\u062D\u064A\u062F\u0629 \u0627\u0644\u0645\u0633\u0645\u0648\u062D \u0628\u0647\u0627):
${pointsBlock}${examplesBlock ? `
\u0623\u0645\u062B\u0644\u0629 \u0645\u062D\u0644\u0648\u0644\u0629 \u0645\u0646 \u0627\u0644\u062F\u0631\u0633:
${examplesBlock}` : ""}

\u0627\u0643\u062A\u0628 \u0627\u0644\u062D\u0648\u0627\u0631 \u0627\u0644\u0622\u0646: \u0643\u0644 \u0633\u0637\u0631 speaker \u064A\u0633\u0627\u0648\u064A "teacher" \u0644\u0646\u0648\u0631 \u0623\u0648 "student" \u0644\u0639\u0645\u0631\u060C \u0648text \u0647\u0648 \u0643\u0644\u0627\u0645\u0647 \u0641\u064A \u0627\u0644\u0633\u0637\u0631 \u062F\u0647.` : `Lesson: ${args.topic}
The lesson's key points (the only material allowed):
${pointsBlock}${examplesBlock ? `
Worked examples from the lesson:
${examplesBlock}` : ""}

Write the dialogue now: each line's speaker is "teacher" for Nour or "student" for Omar, and text is what they say in that line.`;
      const resultSchema = object({
        lines: array(object({
          speaker: _enum(["teacher", "student"]),
          text: string2()
        }))
      });
      const result = await ctx.inference.complete(prompt, {
        system,
        schema: resultSchema,
        timeout_secs: 120
      });
      const lines = result.lines.map((l) => ({ speaker: l.speaker, text: l.text.replace(/\s+/g, " ").trim().slice(0, 400) })).filter((l) => l.text.length >= 2).slice(0, 16);
      const speakers = new Set(lines.map((l) => l.speaker));
      if (lines.length < 6 || speakers.size < 2)
        return { ok: false, dialogue: null };
      const db = ctx.db();
      const inserted = await db.insert(lessonDialogues).values({
        userId: user.id,
        bankId: args.bankId,
        topic: args.topic,
        lang: args.lang,
        linesJson: JSON.stringify(lines)
      }).returning();
      ctx.invalidateQueries();
      const saved = inserted[0];
      if (!saved)
        return { ok: false, dialogue: null };
      return {
        ok: true,
        dialogue: {
          id: saved.id,
          bankId: saved.bankId,
          topic: saved.topic,
          lang: saved.lang,
          questionCount: material.topicCount,
          keyPoints,
          lines,
          createdAt: saved.createdAt.getTime()
        }
      };
    }
  }),
  listLessonDialogues: defineAction({
    description: "Lists the signed-in student's saved lesson audio dialogues (\u062A\u062D\u0648\u064A\u0644 \u0627\u0644\u062F\u0631\u0633 \u0644\u062D\u0648\u0627\u0631 \u0635\u0648\u062A\u064A), newest first: id, bank, lesson topic, language, line count and when each was made \u2014 so the student can reopen and replay a dialogue without regenerating it.",
    request: object({ token: tokenField }),
    response: object({
      dialogues: array(object({
        id: number2().int(),
        bankId: string2(),
        topic: string2(),
        lang: _enum(["ar", "en"]),
        lineCount: number2().int(),
        createdAt: number2()
      }))
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const db = ctx.db();
      const rows = await db.select().from(lessonDialogues).where(eq(lessonDialogues.userId, user.id)).orderBy(desc(lessonDialogues.id)).limit(30);
      return {
        dialogues: rows.map((r) => ({
          id: r.id,
          bankId: r.bankId,
          topic: r.topic,
          lang: r.lang,
          lineCount: dialogueLinesOf(r).length,
          createdAt: r.createdAt.getTime()
        }))
      };
    }
  }),
  getLessonDialogue: defineAction({
    description: "Returns one of the signed-in student's saved lesson audio dialogues in full \u2014 the lesson topic and every line with its speaker \u2014 so it can be read and played again. Only the dialogue's owner can open it. The lesson's key points are not stored with the dialogue, so they come back empty here (they are returned at creation time).",
    request: object({
      token: tokenField,
      dialogueId: number2().int().min(1)
    }),
    response: object({ dialogue: lessonDialogueSchema.nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const db = ctx.db();
      const rows = await db.select().from(lessonDialogues).where(eq(lessonDialogues.id, args.dialogueId)).limit(1);
      const row = rows[0];
      if (!row || row.userId !== user.id)
        return { dialogue: null };
      return {
        dialogue: {
          id: row.id,
          bankId: row.bankId,
          topic: row.topic,
          lang: row.lang,
          questionCount: 0,
          keyPoints: [],
          lines: dialogueLinesOf(row),
          createdAt: row.createdAt.getTime()
        }
      };
    }
  }),
  deleteLessonDialogue: defineAction({
    description: "Deletes one of the signed-in student's saved lesson audio dialogues. Only the dialogue's owner can delete it.",
    request: object({
      token: tokenField,
      dialogueId: number2().int().min(1)
    }),
    response: object({ ok: literal(true) }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const db = ctx.db();
      await db.delete(lessonDialogues).where(and(eq(lessonDialogues.id, args.dialogueId), eq(lessonDialogues.userId, user.id)));
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  getLessonDialogueAudio: defineAction({
    description: "Returns a playable audio URL for ONE chunk of ONE line of a stored lesson audio dialogue, voiced by the platform's natural production voice in the dialogue's own language \u2014 never the device synthesizer. The spoken text is re-read on the server from the student's own stored dialogue (the client names only the dialogue id, line index and chunk part, so arbitrary text can never be synthesized). Lines are split into chunks for a fast start (the client asks for part 0, 1, \u2026 up to total-1) and every chunk's MP3 is cached in blob storage under a hash of its exact text, so a line is synthesized once and then served instantly. Signed-in accounts only, and only the dialogue's owner can hear it.",
    privileged: [PrivilegedContracts.synthesizeSpeech],
    request: object({
      token: string2().min(10).max(120),
      dialogueId: number2().int().min(1),
      lineIndex: number2().int().min(0).max(15),
      part: number2().int().min(0).max(23)
    }),
    response: object({
      ok: boolean2(),
      url: string2().nullable(),
      total: number2()
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, url: null, total: 0 };
      const db = ctx.db();
      const rows = await db.select().from(lessonDialogues).where(eq(lessonDialogues.id, args.dialogueId)).limit(1);
      const row = rows[0];
      if (!row || row.userId !== user.id)
        return { ok: false, url: null, total: 0 };
      const lines = dialogueLinesOf(row);
      const line = lines[args.lineIndex];
      if (!line)
        return { ok: false, url: null, total: 0 };
      const chunks = splitSpeechChunks(line.text);
      const chunk = chunks[args.part];
      if (!chunk)
        return { ok: false, url: null, total: chunks.length };
      const key = `audio/dialogue/v1/${line.speaker}/${row.lang}/${await sha256Hex(chunk)}.mp3`;
      if (!await ctx.blobs.head(key)) {
        const res = await ctx.executePrivileged(PrivilegedContracts.synthesizeSpeech, {
          text: chunk,
          language: row.lang
        });
        if (!res.ok || !res.audioBase64)
          return { ok: false, url: null, total: chunks.length };
        const bin = atob(res.audioBase64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0;i < bin.length; i++)
          bytes[i] = bin.charCodeAt(i);
        await ctx.blobs.put(key, bytes, { contentType: "audio/mpeg" });
      }
      return { ok: true, url: await ctx.blobs.getUrl(key), total: chunks.length };
    }
  }),
  adminListCurriculumFacts: defineAction({
    description: "Admin only: lists every stored curriculum fact (\u062D\u0642\u0627\u0626\u0642 \u0627\u0644\u0645\u0646\u0647\u062C \u0627\u0644\u062D\u0627\u0644\u064A) the AI study assistant answers from, for the admin panel's curriculum-facts section.",
    request: object({ token: string2().min(10).max(120) }),
    response: object({
      facts: array(object({
        id: number2(),
        factKey: string2().nullable(),
        factAr: string2(),
        factEn: string2(),
        keywords: string2(),
        updatedAt: number2()
      }))
    }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin)
        return { facts: [] };
      const db = ctx.db();
      const rows = await db.select().from(curriculumFacts).orderBy(curriculumFacts.id);
      return {
        facts: rows.map((f) => ({
          id: f.id,
          factKey: f.factKey,
          factAr: f.factAr,
          factEn: f.factEn,
          keywords: f.keywords,
          updatedAt: f.updatedAt.getTime()
        }))
      };
    }
  }),
  adminUpsertCurriculumFact: defineAction({
    description: "Admin only: adds a new curriculum fact or updates an existing one (Arabic + English text plus comma-separated match keywords). The AI study assistant answers from the updated facts immediately, so editing a fact when the curriculum changes changes the assistant's answers to the new curriculum.",
    request: object({
      token: string2().min(10).max(120),
      id: number2().int().positive().optional(),
      factAr: string2().trim().min(5).max(1500),
      factEn: string2().trim().min(5).max(1500),
      keywords: string2().trim().max(500).default("")
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin)
        return { ok: false, error: "unauthorized" };
      const db = ctx.db();
      if (args.id) {
        const rows = await db.select().from(curriculumFacts).where(eq(curriculumFacts.id, args.id)).limit(1);
        if (!rows[0])
          return { ok: false, error: "fact_not_found" };
        await db.update(curriculumFacts).set({ factAr: args.factAr, factEn: args.factEn, keywords: args.keywords, updatedAt: new Date }).where(eq(curriculumFacts.id, args.id));
      } else {
        await db.insert(curriculumFacts).values({
          factAr: args.factAr,
          factEn: args.factEn,
          keywords: args.keywords
        });
      }
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  adminDeleteCurriculumFact: defineAction({
    description: "Admin only: deletes one curriculum fact. The AI study assistant stops using it from its next answer (a built-in fallback still guards the current 3rd-secondary English story fact).",
    request: object({
      token: string2().min(10).max(120),
      id: number2().int().positive()
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin)
        return { ok: false, error: "unauthorized" };
      const db = ctx.db();
      await db.delete(curriculumFacts).where(eq(curriculumFacts.id, args.id));
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  getAnnouncements: defineAction({
    description: "Returns the official announcements and contests from the admin that target the signed-in account: everything published for all students plus, for a student, the ones published for exactly their grade (non-student accounts see all of them). Newest first, each with its prize (contests), optional deadline, total contest entries and whether the caller already entered the contest.",
    request: object({ token: tokenField }),
    response: object({
      ok: boolean2(),
      items: array(object({
        id: number2(),
        kind: _enum(["announcement", "contest"]),
        title: string2(),
        body: string2(),
        prize: string2().nullable(),
        targetGrade: string2().nullable(),
        endsAt: number2().nullable(),
        entriesCount: number2(),
        entered: boolean2(),
        createdAt: number2()
      }))
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, items: [] };
      const db = ctx.db();
      const rows = await db.select().from(announcements).orderBy(desc(announcements.id)).limit(100);
      const visible = user.role === "student" ? rows.filter((a) => a.targetGrade === null || a.targetGrade === user.grade) : rows;
      const entryRows = await db.select({ announcementId: announcementEntries.announcementId, userId: announcementEntries.userId }).from(announcementEntries);
      const counts = new Map;
      const mine = new Set;
      for (const e of entryRows) {
        counts.set(e.announcementId, (counts.get(e.announcementId) ?? 0) + 1);
        if (e.userId === user.id)
          mine.add(e.announcementId);
      }
      return {
        ok: true,
        items: visible.map((a) => ({
          id: a.id,
          kind: a.kind,
          title: a.title,
          body: a.body,
          prize: a.prize,
          targetGrade: a.targetGrade,
          endsAt: a.endsAt ? a.endsAt.getTime() : null,
          entriesCount: counts.get(a.id) ?? 0,
          entered: mine.has(a.id),
          createdAt: a.createdAt.getTime()
        }))
      };
    }
  }),
  joinOfficialContest: defineAction({
    description: "Enters the signed-in student into one official admin contest (\u0627\u0634\u062A\u0631\u0627\u0643 \u0641\u064A \u0645\u0633\u0627\u0628\u0642\u0629 \u0631\u0633\u0645\u064A\u0629). Only students may enter, only a contest (not a plain announcement), only one targeting all students or exactly the student's grade, and only before its deadline when it has one. Entering twice is a no-op that still answers ok with entered=true.",
    request: object({
      token: tokenField,
      announcementId: number2().int().positive()
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      entered: boolean2(),
      entriesCount: number2()
    }),
    async handler(ctx, args) {
      const fail = (error) => ({ ok: false, error, entered: false, entriesCount: 0 });
      const user = await userForToken(ctx, args.token);
      if (!user)
        return fail("unauthorized");
      if (user.role !== "student")
        return fail("students_only");
      const db = ctx.db();
      const rows = await db.select().from(announcements).where(eq(announcements.id, args.announcementId)).limit(1);
      const ann = rows[0];
      if (!ann)
        return fail("not_found");
      if (ann.kind !== "contest")
        return fail("not_contest");
      if (ann.targetGrade !== null && ann.targetGrade !== user.grade)
        return fail("wrong_grade");
      if (ann.endsAt && ann.endsAt.getTime() < Date.now())
        return fail("contest_ended");
      const existing = await db.select({ id: announcementEntries.id }).from(announcementEntries).where(and(eq(announcementEntries.announcementId, ann.id), eq(announcementEntries.userId, user.id))).limit(1);
      if (!existing[0]) {
        await db.insert(announcementEntries).values({ announcementId: ann.id, userId: user.id });
      }
      const all = await db.select({ id: announcementEntries.id }).from(announcementEntries).where(eq(announcementEntries.announcementId, ann.id));
      ctx.invalidateQueries();
      return { ok: true, error: null, entered: true, entriesCount: all.length };
    }
  }),
  adminListAnnouncements: defineAction({
    description: "Admin only: lists every official announcement and contest (newest first), each with its kind, prize, target grade, deadline and total contest entries, for the admin panel's announcements section.",
    request: object({ token: string2().min(10).max(120) }),
    response: object({
      items: array(object({
        id: number2(),
        kind: _enum(["announcement", "contest"]),
        title: string2(),
        body: string2(),
        prize: string2().nullable(),
        targetGrade: string2().nullable(),
        endsAt: number2().nullable(),
        entriesCount: number2(),
        createdAt: number2()
      }))
    }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin)
        return { items: [] };
      const db = ctx.db();
      const rows = await db.select().from(announcements).orderBy(desc(announcements.id)).limit(200);
      const entryRows = await db.select({ announcementId: announcementEntries.announcementId }).from(announcementEntries);
      const counts = new Map;
      for (const e of entryRows)
        counts.set(e.announcementId, (counts.get(e.announcementId) ?? 0) + 1);
      return {
        items: rows.map((a) => ({
          id: a.id,
          kind: a.kind,
          title: a.title,
          body: a.body,
          prize: a.prize,
          targetGrade: a.targetGrade,
          endsAt: a.endsAt ? a.endsAt.getTime() : null,
          entriesCount: counts.get(a.id) ?? 0,
          createdAt: a.createdAt.getTime()
        }))
      };
    }
  }),
  adminUpsertAnnouncement: defineAction({
    description: "Admin only: publishes a new official announcement or contest, or edits an existing one. kind is 'announcement' or 'contest' (a contest carries the prize text); targetGrade null reaches every student, otherwise only students of that one grade see it and get notified. endsAt is an optional deadline date (YYYY-MM-DD) after which a contest stops accepting entries.",
    request: object({
      token: string2().min(10).max(120),
      id: number2().int().positive().optional(),
      kind: _enum(["announcement", "contest"]),
      title: string2().trim().min(3).max(200),
      body: string2().trim().min(5).max(3000),
      prize: string2().trim().max(300).optional(),
      targetGrade: string2().regex(/^(prim|prep|sec)[1-6]$/).nullable().optional(),
      endsAt: string2().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional()
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), id: number2().nullable() }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin)
        return { ok: false, error: "unauthorized", id: null };
      const db = ctx.db();
      const prize = args.kind === "contest" ? args.prize?.trim() ? args.prize.trim() : null : null;
      const endsAt = args.endsAt ? new Date(`${args.endsAt}T23:59:59`) : null;
      if (args.endsAt && Number.isNaN(endsAt?.getTime()))
        return { ok: false, error: "invalid_date", id: null };
      const values = {
        kind: args.kind,
        title: args.title,
        body: args.body,
        prize,
        targetGrade: args.targetGrade ?? null,
        endsAt
      };
      if (args.id) {
        const rows = await db.select({ id: announcements.id }).from(announcements).where(eq(announcements.id, args.id)).limit(1);
        if (!rows[0])
          return { ok: false, error: "not_found", id: null };
        await db.update(announcements).set(values).where(eq(announcements.id, args.id));
        ctx.invalidateQueries();
        return { ok: true, error: null, id: args.id };
      }
      const inserted = await db.insert(announcements).values({ ...values, createdByUserId: admin.id }).returning({ id: announcements.id });
      ctx.invalidateQueries();
      return { ok: true, error: null, id: inserted[0]?.id ?? null };
    }
  }),
  adminDeleteAnnouncement: defineAction({
    description: "Admin only: deletes one official announcement or contest together with all of its contest entries. Students stop seeing it at once.",
    request: object({
      token: string2().min(10).max(120),
      id: number2().int().positive()
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin)
        return { ok: false, error: "unauthorized" };
      const db = ctx.db();
      await db.delete(announcementEntries).where(eq(announcementEntries.announcementId, args.id));
      await db.delete(announcements).where(eq(announcements.id, args.id));
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  getLearningPath: defineAction({
    description: "Returns one subject bank's learning path: its topics in bank order as stages, each with the signed-in student's attempts, best score and pass state on that topic. A stage is passed by a topic quiz of at least 5 questions scored 60% or more; a stage unlocks only when every earlier stage is passed. Signed-in accounts only.",
    privileged: [PrivilegedContracts.bankTopics],
    request: object({
      token: tokenField,
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/)
    }),
    response: object({
      bankId: string2(),
      total: number2(),
      passedCount: number2(),
      stages: array(object({
        name: string2(),
        count: number2(),
        attempts: number2(),
        bestPct: number2().nullable(),
        passed: boolean2(),
        unlocked: boolean2()
      }))
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const result = await ctx.executePrivileged(PrivilegedContracts.bankTopics, { bankId: args.bankId });
      const db = ctx.db();
      const rows = await db.select().from(attempts).where(and(eq(attempts.userId, user.id), eq(attempts.bankId, args.bankId)));
      const byTopic = new Map;
      for (const r of rows) {
        if (!r.topic)
          continue;
        const cur = byTopic.get(r.topic) ?? { attempts: 0, bestPct: null, passed: false };
        cur.attempts += 1;
        cur.bestPct = cur.bestPct === null ? r.scorePct : Math.max(cur.bestPct, r.scorePct);
        if (r.total >= 5 && r.scorePct >= 60)
          cur.passed = true;
        byTopic.set(r.topic, cur);
      }
      let chainUnlocked = true;
      const stages = result.topics.map((tp) => {
        const info = byTopic.get(tp.name);
        const passed = info?.passed ?? false;
        const unlocked = chainUnlocked;
        chainUnlocked = chainUnlocked && passed;
        return {
          name: tp.name,
          count: tp.count,
          attempts: info?.attempts ?? 0,
          bestPct: info?.bestPct ?? null,
          passed,
          unlocked
        };
      });
      return {
        bankId: args.bankId,
        total: result.total,
        passedCount: stages.filter((s) => s.passed).length,
        stages
      };
    }
  }),
  getExamNightSession: defineAction({
    description: "Builds one focused exam-night review session for a subject bank: short summaries for up to three of the bank's topics (each composed only from that topic's own questions' explanations, the same source as the audio explanations) plus 20 questions sampled from the whole bank with their answers and explanations for rapid review with instant feedback. The sample seed derives from the student's local date and account, so the session is stable through the day. Signed-in accounts only.",
    privileged: [PrivilegedContracts.sampleBank, PrivilegedContracts.bankTopics, PrivilegedContracts.topicScript],
    request: object({
      token: tokenField,
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      today: string2().regex(/^\d{4}-\d{2}-\d{2}$/)
    }),
    response: object({
      bankId: string2(),
      summaries: array(object({ topic: string2(), script: string2(), facts: number2() })),
      questions: array(questionSchema)
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      let seed = user.id * 7919;
      for (let i = 0;i < args.today.length; i++)
        seed += args.today.charCodeAt(i) * (i + 3);
      const topicsResult = await ctx.executePrivileged(PrivilegedContracts.bankTopics, { bankId: args.bankId });
      const summaries = [];
      for (const tp of topicsResult.topics.slice(0, 3)) {
        try {
          const s = await ctx.executePrivileged(PrivilegedContracts.topicScript, {
            bankId: args.bankId,
            topic: tp.name
          });
          if (s.facts > 0 && s.script.trim().length > 0) {
            summaries.push({ topic: tp.name, script: s.script, facts: s.facts });
          }
        } catch {}
      }
      const sampled = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
        bankId: args.bankId,
        count: 20,
        seed
      });
      return { bankId: args.bankId, summaries, questions: sampled.questions };
    }
  }),
  getLessonSummary: defineAction({
    description: "Returns the one-page summary sheet for one topic (lesson) of one subject bank: the key laws/definitions/rules distilled from that topic's own questions' explanations, plus worked examples \u2014 real questions from the topic with their correct answer and full explanation. Composed entirely from the bank's own content; the client renders it as a clean printable page the student can save as an image or copy as text. Signed-in accounts only.",
    privileged: [PrivilegedContracts.topicSummary],
    request: object({
      token: tokenField,
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      topic: string2().min(1).max(120)
    }),
    response: object({
      bankId: string2(),
      topic: string2(),
      questionCount: number2().int(),
      keyPoints: array(string2()),
      examples: array(object({ q: string2(), answer: string2(), why: string2() }))
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const result = await ctx.executePrivileged(PrivilegedContracts.topicSummary, {
        bankId: args.bankId,
        topic: args.topic
      });
      return {
        bankId: args.bankId,
        topic: args.topic,
        questionCount: result.topicCount,
        keyPoints: result.keyPoints,
        examples: result.examples
      };
    }
  }),
  getMindMap: defineAction({
    description: "Returns one lesson's mind map: the lesson as the central node and its own key points grouped into coloured branches \u2014 core ideas, laws & rules, definitions & terms, and further details \u2014 plus worked examples (real questions from the lesson with their correct answer and explanation). Everything is composed from the lesson's own questions; branches with no real material are omitted rather than invented. Signed-in accounts only.",
    privileged: [PrivilegedContracts.mindMap],
    request: object({
      token: tokenField,
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      topic: string2().min(1).max(120)
    }),
    response: object({
      bankId: string2(),
      topic: string2(),
      questionCount: number2().int(),
      branches: array(object({
        key: _enum(["ideas", "laws", "definitions", "details"]),
        points: array(string2())
      })),
      examples: array(object({ q: string2(), answer: string2(), why: string2() }))
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const result = await ctx.executePrivileged(PrivilegedContracts.mindMap, {
        bankId: args.bankId,
        topic: args.topic
      });
      const definitionRe = /\u062A\u0639\u0631\u064A\u0641|\u064A\u0639\u0646\u064A|\u064A\u064F\u0642\u0635\u062F|\u064A\u0642\u0635\u062F \u0628\u0640|\u064A\u064F\u0633\u0645\u0649|\u062A\u064F\u0633\u0645\u0649|\u064A\u0633\u0645\u0649|\u062A\u0633\u0645\u0649|\u0627\u0644\u0645\u0642\u0635\u0648\u062F \u0628\u0640|\u0639\u0628\u0627\u0631\u0629 \u0639\u0646|\u0647\u0648 \u0623\u0646|\u0647\u064A \u0623\u0646|\bdefinition\b|\bmeans\b|\bis called\b/i;
      const lawRe = /\u0642\u0627\u0646\u0648\u0646|\u0642\u0627\u0639\u062F\u0629|\u0645\u0639\u0627\u062F\u0644\u0629|\u0635\u064A\u063A\u0629|\u0646\u0638\u0631\u064A\u0629|\u064A\u064F\u0631\u0641\u0639|\u064A\u064F\u0646\u0635\u0628|\u064A\u064F\u062C\u0631|\u064A\u064F\u062C\u0632\u0645|\u0639\u0644\u0627\u0645\u0629 (?:\u0631\u0641\u0639|\u0646\u0635\u0628|\u062C\u0631|\u0625\u0639\u0631\u0627\u0628)|\u0625\u0639\u0631\u0627\u0628|\u0641\u0627\u0639\u0644|\u0645\u0641\u0639\u0648\u0644 \u0628\u0647|\u062D\u0627\u0644 \u0645\u0646\u0635\u0648\u0628|\u0646\u0639\u062A|\u0645\u0628\u062A\u062F\u0623|\u062E\u0628\u0631 \u0645\u0631\u0641\u0648\u0639|\u0625\u0630\u0627 \u0643\u0627\u0646|\u0639\u0646\u062F (?:\u062C\u0645\u0639|\u0637\u0631\u062D|\u0636\u0631\u0628|\u0642\u0633\u0645\u0629)|\u0627\u0644\u0645\u062C\u0645\u0648\u0639|\u062D\u0627\u0635\u0644|\u0646\u0627\u062A\u062C|\u064A\u0633\u0627\u0648\u064A|\u0628\u0627\u0644\u062A\u0639\u0648\u064A\u0636|\u0627\u0644\u062E\u0637\u0648\u0627\u062A|\u0623\u0648\u0644\u0627\u064B.*\u062B\u0627\u0646\u064A\u0627\u064B|\blaw\b|\brule\b|\bformula\b|\bequation\b/i;
      const ideas = [];
      const laws = [];
      const definitions = [];
      for (const point of result.keyPoints) {
        if (definitionRe.test(point))
          definitions.push(point);
        else if (lawRe.test(point))
          laws.push(point);
        else
          ideas.push(point);
      }
      const details = [];
      while (ideas.length > 6)
        details.push(ideas.pop());
      while (laws.length > 6)
        details.push(laws.pop());
      while (definitions.length > 6)
        details.push(definitions.pop());
      details.splice(8);
      const branches = [];
      if (ideas.length > 0)
        branches.push({ key: "ideas", points: ideas });
      if (laws.length > 0)
        branches.push({ key: "laws", points: laws });
      if (definitions.length > 0)
        branches.push({ key: "definitions", points: definitions });
      if (details.length > 0)
        branches.push({ key: "details", points: details });
      if (branches.length === 1 && branches[0].points.length >= 6) {
        const only = branches[0];
        const tail = only.points.splice(Math.ceil(only.points.length / 2));
        branches.push({ key: "details", points: tail });
      }
      return {
        bankId: args.bankId,
        topic: args.topic,
        questionCount: result.topicCount,
        branches,
        examples: result.examples
      };
    }
  }),
  getAnalytics: defineAction({
    description: "Returns the signed-in student's performance analytics: for each of the last 8 Monday-start weeks and each subject they attempted, the question-weighted average score (correct \xF7 answered), attempt and question counts, plus an overall weekly series. Each subject carries a trend (up/down/flat/new) comparing the second half of its active weeks against the first half. Signed-in accounts only.",
    request: object({ token: tokenField }),
    response: object({
      weeks: array(string2()),
      subjects: array(object({
        subject: string2(),
        points: array(object({
          weekStart: string2(),
          avgPct: number2().nullable(),
          attempts: number2(),
          questions: number2()
        })),
        trend: _enum(["up", "down", "flat", "new"]),
        avgPct: number2().nullable(),
        attempts: number2()
      })),
      overall: array(object({
        weekStart: string2(),
        avgPct: number2().nullable(),
        attempts: number2(),
        questions: number2()
      }))
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const db = ctx.db();
      const todayUtc = new Date().toISOString().slice(0, 10);
      const thisMonday = leagueWeekStart(todayUtc);
      const weeks = [];
      for (let i = 7;i >= 0; i--)
        weeks.push(shiftLocalDate(thisMonday, -7 * i));
      const weekIndex = new Map(weeks.map((w, i) => [w, i]));
      const blankBuckets = () => weeks.map(() => ({ correct: 0, total: 0, attempts: 0 }));
      const overallBuckets = blankBuckets();
      const subjectBuckets = new Map;
      const rows = await db.select().from(attempts).where(eq(attempts.userId, user.id));
      for (const r of rows) {
        const day = r.createdAt.toISOString().slice(0, 10);
        const idx = weekIndex.get(leagueWeekStart(day));
        if (idx === undefined)
          continue;
        const ob = overallBuckets[idx];
        ob.correct += r.correct;
        ob.total += r.total;
        ob.attempts += 1;
        let sb = subjectBuckets.get(r.subject);
        if (!sb) {
          sb = blankBuckets();
          subjectBuckets.set(r.subject, sb);
        }
        const b = sb[idx];
        b.correct += r.correct;
        b.total += r.total;
        b.attempts += 1;
      }
      const pct = (b) => b.total > 0 ? Math.round(b.correct / b.total * 1000) / 10 : null;
      const toPoints = (buckets) => buckets.map((b, i) => ({
        weekStart: weeks[i],
        avgPct: pct(b),
        attempts: b.attempts,
        questions: b.total
      }));
      const subjects = [...subjectBuckets.entries()].map(([subject, buckets]) => {
        const active = buckets.filter((b) => b.attempts > 0);
        let trend = "new";
        if (active.length >= 2) {
          const half = Math.floor(active.length / 2);
          const first = active.slice(0, half);
          const second = active.slice(half);
          const avgOf = (bs) => {
            const c = bs.reduce((s, b) => s + b.correct, 0);
            const t = bs.reduce((s, b) => s + b.total, 0);
            return t > 0 ? c / t * 100 : 0;
          };
          const diff = avgOf(second) - avgOf(first);
          trend = diff >= 5 ? "up" : diff <= -5 ? "down" : "flat";
        }
        const totalCorrect = buckets.reduce((s, b) => s + b.correct, 0);
        const totalQuestions = buckets.reduce((s, b) => s + b.total, 0);
        return {
          subject,
          points: toPoints(buckets),
          trend,
          avgPct: totalQuestions > 0 ? Math.round(totalCorrect / totalQuestions * 1000) / 10 : null,
          attempts: buckets.reduce((s, b) => s + b.attempts, 0)
        };
      }).sort((a, b) => b.attempts - a.attempts);
      return { weeks, subjects, overall: toPoints(overallBuckets) };
    }
  }),
  listCommunityQuestions: defineAction({
    description: "Lists the newest community questions (optionally only one subject bank's), each with its author, the author's rank tier, the answer count and whether a best answer has been pinned. Signed-in accounts only.",
    request: object({
      token: tokenField,
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/).optional()
    }),
    response: object({ questions: array(communityQuestionSchema) }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const db = ctx.db();
      const rows = await db.select().from(communityQuestions).orderBy(desc(communityQuestions.id)).limit(120);
      const filtered = args.bankId ? rows.filter((r) => r.bankId === args.bankId) : rows;
      const shown = filtered.slice(0, 60);
      const userRows = await db.select({ id: users.id, name: users.name, avatarPreset: users.avatarPreset, role: users.role }).from(users);
      const userOf = new Map(userRows.map((u) => [u.id, u]));
      const rankTiers = await allTimeRankTiers(ctx);
      const answerRows = await db.select({ questionId: communityAnswers.questionId, isBest: communityAnswers.isBest }).from(communityAnswers);
      const counts = new Map;
      for (const a of answerRows) {
        const cur = counts.get(a.questionId) ?? { count: 0, hasBest: false };
        cur.count += 1;
        if (a.isBest === 1)
          cur.hasBest = true;
        counts.set(a.questionId, cur);
      }
      return {
        questions: shown.map((q) => ({
          id: q.id,
          title: q.title,
          body: q.body,
          bankId: q.bankId,
          stage: q.stage,
          grade: q.grade,
          subject: q.subject,
          authorName: userOf.get(q.userId)?.name ?? "",
          authorIsAdmin: userOf.get(q.userId)?.role === "admin",
          authorAvatarPreset: userOf.get(q.userId)?.avatarPreset ?? null,
          authorRankTier: rankTiers.get(q.userId) ?? "bronze",
          mine: q.userId === user.id,
          answersCount: counts.get(q.id)?.count ?? 0,
          hasBest: counts.get(q.id)?.hasBest ?? false,
          createdAt: q.createdAt.toISOString()
        }))
      };
    }
  }),
  getCommunityQuestion: defineAction({
    description: "Returns one community question with all its answers \u2014 the pinned best answer first, then the rest oldest-first \u2014 each answer carrying its author's name and rank tier. Signed-in accounts only.",
    request: object({
      token: tokenField,
      id: number2().int().min(1)
    }),
    response: object({
      question: communityQuestionSchema.extend({ canPin: boolean2() }),
      answers: array(communityAnswerSchema)
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const db = ctx.db();
      const qRows = await db.select().from(communityQuestions).where(eq(communityQuestions.id, args.id)).limit(1);
      const q = qRows[0];
      if (!q)
        throw new Error("question_not_found");
      const userRows = await db.select({ id: users.id, name: users.name, avatarPreset: users.avatarPreset, role: users.role }).from(users);
      const userOf = new Map(userRows.map((u) => [u.id, u]));
      const rankTiers = await allTimeRankTiers(ctx);
      const aRows = await db.select().from(communityAnswers).where(eq(communityAnswers.questionId, q.id));
      const sorted = [...aRows].sort((a, b) => b.isBest - a.isBest || a.createdAt.getTime() - b.createdAt.getTime() || a.id - b.id);
      return {
        question: {
          id: q.id,
          title: q.title,
          body: q.body,
          bankId: q.bankId,
          stage: q.stage,
          grade: q.grade,
          subject: q.subject,
          authorName: userOf.get(q.userId)?.name ?? "",
          authorIsAdmin: userOf.get(q.userId)?.role === "admin",
          authorAvatarPreset: userOf.get(q.userId)?.avatarPreset ?? null,
          authorRankTier: rankTiers.get(q.userId) ?? "bronze",
          mine: q.userId === user.id,
          answersCount: aRows.length,
          hasBest: aRows.some((a) => a.isBest === 1),
          createdAt: q.createdAt.toISOString(),
          canPin: q.userId === user.id
        },
        answers: sorted.map((a) => ({
          id: a.id,
          body: a.body,
          authorName: userOf.get(a.userId)?.name ?? "",
          authorIsAdmin: userOf.get(a.userId)?.role === "admin",
          authorAvatarPreset: userOf.get(a.userId)?.avatarPreset ?? null,
          authorRankTier: rankTiers.get(a.userId) ?? "bronze",
          isBest: a.isBest === 1,
          mine: a.userId === user.id,
          createdAt: a.createdAt.toISOString()
        }))
      };
    }
  }),
  postCommunityQuestion: defineAction({
    description: "Posts a new community question about one subject bank's lessons for other students to answer. Signed-in accounts only.",
    request: object({
      token: tokenField,
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      title: string2().trim().min(3).max(120),
      body: string2().trim().min(3).max(1000)
    }),
    response: object({ id: number2() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const [grade = "", ...rest] = args.bankId.split("-");
      const stage = grade.startsWith("prim") ? "prim" : grade.startsWith("prep") ? "prep" : "sec";
      const db = ctx.db();
      const result = await db.insert(communityQuestions).values({
        userId: user.id,
        bankId: args.bankId,
        stage,
        grade,
        subject: rest.join("-"),
        title: args.title,
        body: args.body
      }).returning({ id: communityQuestions.id });
      const inserted = result[0];
      if (!inserted)
        throw new Error("postCommunityQuestion: insert returned no rows");
      ctx.invalidateQueries();
      return { id: inserted.id };
    }
  }),
  postCommunityAnswer: defineAction({
    description: "Posts an answer to a community question. Signed-in accounts only.",
    request: object({
      token: tokenField,
      questionId: number2().int().min(1),
      body: string2().trim().min(2).max(1000)
    }),
    response: object({ id: number2() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const db = ctx.db();
      const qRows = await db.select({ id: communityQuestions.id }).from(communityQuestions).where(eq(communityQuestions.id, args.questionId)).limit(1);
      if (!qRows[0])
        throw new Error("question_not_found");
      const result = await db.insert(communityAnswers).values({ questionId: args.questionId, userId: user.id, body: args.body }).returning({ id: communityAnswers.id });
      const inserted = result[0];
      if (!inserted)
        throw new Error("postCommunityAnswer: insert returned no rows");
      ctx.invalidateQueries();
      return { id: inserted.id };
    }
  }),
  pinBestAnswer: defineAction({
    description: "Pins one answer as the best answer of a community question \u2014 only the question's author can pin, and never their own answer. The pinned answer's author earns 15 points in the shared game-points pool (which also feeds their rank), awarded exactly once per answer via a dedupe ref. Re-pinning a different answer moves the pin; the earlier award is not revoked.",
    privileged: [PrivilegedContracts.supabaseSyncGameResult],
    request: object({
      token: tokenField,
      questionId: number2().int().min(1),
      answerId: number2().int().min(1),
      today: string2().regex(/^\d{4}-\d{2}-\d{2}$/)
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      pointsAwarded: number2()
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "auth_required", pointsAwarded: 0 };
      const db = ctx.db();
      const qRows = await db.select().from(communityQuestions).where(eq(communityQuestions.id, args.questionId)).limit(1);
      const q = qRows[0];
      if (!q)
        return { ok: false, error: "question_not_found", pointsAwarded: 0 };
      if (q.userId !== user.id)
        return { ok: false, error: "not_author", pointsAwarded: 0 };
      const aRows = await db.select().from(communityAnswers).where(eq(communityAnswers.id, args.answerId)).limit(1);
      const a = aRows[0];
      if (!a || a.questionId !== q.id)
        return { ok: false, error: "answer_not_found", pointsAwarded: 0 };
      if (a.userId === user.id)
        return { ok: false, error: "own_answer", pointsAwarded: 0 };
      await db.update(communityAnswers).set({ isBest: 0 }).where(eq(communityAnswers.questionId, q.id));
      await db.update(communityAnswers).set({ isBest: 1 }).where(eq(communityAnswers.id, a.id));
      const ref = `bestanswer:${a.id}`;
      const existing = await db.select({ id: gameResults.id }).from(gameResults).where(eq(gameResults.ref, ref)).limit(1);
      let pointsAwarded = 0;
      if (!existing[0]) {
        await db.insert(gameResults).values({
          userId: a.userId,
          gameType: "community",
          ref,
          bankId: q.bankId,
          stage: q.stage,
          grade: q.grade,
          subject: q.subject,
          points: BEST_ANSWER_POINTS,
          correct: 1,
          total: 1,
          durationSec: 0,
          localDate: args.today,
          dailyBonus: 0
        });
        pointsAwarded = BEST_ANSWER_POINTS;
        const author = await userRowById(ctx, a.userId);
        if (author?.supabaseId) {
          try {
            await ctx.executePrivileged(PrivilegedContracts.supabaseSyncGameResult, {
              supabaseUserId: author.supabaseId,
              game: "community",
              points: BEST_ANSWER_POINTS
            });
          } catch {}
        }
      }
      ctx.invalidateQueries();
      return { ok: true, error: null, pointsAwarded };
    }
  }),
  getQuests: defineAction({
    description: "Returns the signed-in student's daily and weekly quests with live progress computed from their own real activity (exam questions answered, game rounds played, points earned by playing, online match wins), each quest's point reward, and whether its reward was already claimed for the current day/week.",
    request: object({
      token: tokenField,
      today: string2().regex(/^\d{4}-\d{2}-\d{2}$/)
    }),
    response: object({
      ok: boolean2(),
      quests: array(object({
        id: string2(),
        period: _enum(["daily", "weekly"]),
        target: number2(),
        reward: number2(),
        progress: number2(),
        claimed: boolean2()
      }))
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, quests: [] };
      const db = ctx.db();
      const progress = await questProgressMap(ctx, user.id, args.today);
      const claimRows = await db.select({ ref: gameResults.ref }).from(gameResults).where(and(eq(gameResults.userId, user.id), eq(gameResults.gameType, "quest")));
      const claimedRefs = new Set(claimRows.map((r) => r.ref));
      return {
        ok: true,
        quests: QUEST_DEFS.map((def) => ({
          id: def.id,
          period: def.period,
          target: def.target,
          reward: def.reward,
          progress: Math.min(progress.get(def.id) ?? 0, def.target),
          claimed: claimedRefs.has(`quest:${def.id}:${questPeriodKey(def, args.today)}`)
        }))
      };
    }
  }),
  claimQuest: defineAction({
    description: "Claims a completed quest's point reward. The server recomputes the quest's progress from the student's real activity; the reward lands in the shared points pool exactly once per quest per day/week (dedupe ref), so it also moves the student's level, rank and league standing.",
    request: object({
      token: tokenField,
      questId: string2().min(1).max(30),
      today: string2().regex(/^\d{4}-\d{2}-\d{2}$/)
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), pointsAwarded: number2() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", pointsAwarded: 0 };
      const def = QUEST_DEFS.find((d) => d.id === args.questId);
      if (!def)
        return { ok: false, error: "quest_not_found", pointsAwarded: 0 };
      const progress = await questProgressMap(ctx, user.id, args.today);
      if ((progress.get(def.id) ?? 0) < def.target)
        return { ok: false, error: "quest_incomplete", pointsAwarded: 0 };
      const db = ctx.db();
      const ref = `quest:${def.id}:${questPeriodKey(def, args.today)}`;
      const existing = await db.select({ id: gameResults.id }).from(gameResults).where(and(eq(gameResults.userId, user.id), eq(gameResults.ref, ref))).limit(1);
      if (existing[0])
        return { ok: false, error: "already_claimed", pointsAwarded: 0 };
      await insertPoolRow(ctx, user, {
        gameType: "quest",
        points: def.reward,
        ref,
        bankId: "quest",
        subject: "quest",
        localDate: args.today
      });
      ctx.invalidateQueries();
      return { ok: true, error: null, pointsAwarded: def.reward };
    }
  }),
  getDailyReward: defineAction({
    description: "Returns the daily reward box state for the signed-in student: whether today's box was already claimed, the current consecutive-claim streak, and the streak/points the next claim would grant (the reward grows with the streak, with a bonus every 7th day). shieldReady is true when exactly one day was missed and a store-bought streak shield is held, so the next claim keeps the streak alive.",
    request: object({
      token: tokenField,
      today: string2().regex(/^\d{4}-\d{2}-\d{2}$/)
    }),
    response: object({
      ok: boolean2(),
      claimedToday: boolean2(),
      streak: number2(),
      nextStreak: number2(),
      nextPoints: number2(),
      lastPoints: number2(),
      shieldReady: boolean2()
    }),
    async handler(ctx, args) {
      const empty = { ok: false, claimedToday: false, streak: 0, nextStreak: 1, nextPoints: rewardPointsForStreak(1), lastPoints: 0, shieldReady: false };
      const user = await userForToken(ctx, args.token);
      if (!user)
        return empty;
      const db = ctx.db();
      const rows = await db.select().from(dailyRewards).where(eq(dailyRewards.userId, user.id)).orderBy(desc(dailyRewards.id)).limit(1);
      const last = rows[0];
      if (!last)
        return { ...empty, ok: true };
      if (last.localDate === args.today) {
        return {
          ok: true,
          claimedToday: true,
          streak: last.streak,
          nextStreak: last.streak + 1,
          nextPoints: rewardPointsForStreak(last.streak + 1),
          lastPoints: last.points,
          shieldReady: false
        };
      }
      const continues = last.localDate === shiftLocalDate(args.today, -1);
      let shieldReady = false;
      if (!continues && last.localDate === shiftLocalDate(args.today, -2)) {
        const shields = await db.select({ id: storePurchases.id }).from(storePurchases).where(and(eq(storePurchases.userId, user.id), eq(storePurchases.itemId, "streak_shield"), eq(storePurchases.used, 0))).limit(1);
        shieldReady = Boolean(shields[0]);
      }
      const nextStreak = continues || shieldReady ? last.streak + 1 : 1;
      return {
        ok: true,
        claimedToday: false,
        streak: continues || shieldReady ? last.streak : 0,
        nextStreak,
        nextPoints: rewardPointsForStreak(nextStreak),
        lastPoints: last.points,
        shieldReady
      };
    }
  }),
  claimDailyReward: defineAction({
    description: "Opens today's reward box: grants points that grow with the student's consecutive-claim-day streak (plus a bonus every 7th day) into the shared points pool, exactly once per local day PER ACCOUNT \u2014 the claim record lives on the server (daily_rewards, unique per user+day), so opening the platform on a second device can never grant the same day twice: the second device reads the same account record and gets 'already_claimed', and two claims racing in the same moment are stopped by the unique index (the losing insert is caught and answered 'already_claimed'). Claiming on back-to-back days builds the streak; skipping a day restarts it at 1 \u2014 unless the student holds a streak shield bought in the points store and missed exactly one day, in which case the shield is consumed and the streak continues (shieldUsed in the response).",
    request: object({
      token: tokenField,
      today: string2().regex(/^\d{4}-\d{2}-\d{2}$/)
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), pointsAwarded: number2(), streak: number2(), shieldUsed: boolean2() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", pointsAwarded: 0, streak: 0, shieldUsed: false };
      const db = ctx.db();
      const todayRows = await db.select().from(dailyRewards).where(and(eq(dailyRewards.userId, user.id), eq(dailyRewards.localDate, args.today))).limit(1);
      if (todayRows[0]) {
        return { ok: false, error: "already_claimed", pointsAwarded: 0, streak: todayRows[0].streak, shieldUsed: false };
      }
      const rows = await db.select().from(dailyRewards).where(eq(dailyRewards.userId, user.id)).orderBy(desc(dailyRewards.id)).limit(1);
      const last = rows[0];
      let streak = last && last.localDate === shiftLocalDate(args.today, -1) ? last.streak + 1 : 1;
      let shieldId = null;
      if (streak === 1 && last && last.localDate === shiftLocalDate(args.today, -2)) {
        const shields = await db.select({ id: storePurchases.id }).from(storePurchases).where(and(eq(storePurchases.userId, user.id), eq(storePurchases.itemId, "streak_shield"), eq(storePurchases.used, 0))).limit(1);
        if (shields[0]) {
          shieldId = shields[0].id;
          streak = last.streak + 1;
        }
      }
      const points = rewardPointsForStreak(streak);
      try {
        await db.insert(dailyRewards).values({ userId: user.id, localDate: args.today, streak, points });
      } catch (e) {
        const text = e instanceof Error ? `${e.message} ${String(e.cause ?? "")}` : String(e);
        if (text.includes("UNIQUE constraint failed")) {
          const again = await db.select().from(dailyRewards).where(and(eq(dailyRewards.userId, user.id), eq(dailyRewards.localDate, args.today))).limit(1);
          return { ok: false, error: "already_claimed", pointsAwarded: 0, streak: again[0]?.streak ?? streak, shieldUsed: false };
        }
        throw e;
      }
      const shieldUsed = shieldId !== null;
      if (shieldId !== null) {
        await db.update(storePurchases).set({ used: 1 }).where(eq(storePurchases.id, shieldId));
      }
      await insertPoolRow(ctx, user, {
        gameType: "rewardbox",
        points,
        ref: `rewardbox:${args.today}`,
        bankId: "rewardbox",
        subject: "rewardbox",
        localDate: args.today
      });
      ctx.invalidateQueries();
      return { ok: true, error: null, pointsAwarded: points, streak, shieldUsed };
    }
  }),
  getFriends: defineAction({
    description: "Returns the signed-in student's friends list \u2014 each friend's name, avatar, rank tier, level and total points \u2014 plus the student's own friend code (their personal link code) to share so others can add them.",
    request: object({ token: tokenField }),
    response: object({ ok: boolean2(), myCode: string2(), friends: array(personEntrySchema) }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, myCode: "", friends: [] };
      const db = ctx.db();
      const rows = await db.select({ friendId: friendships.friendId }).from(friendships).where(eq(friendships.userId, user.id));
      const tiers = await allTimeRankTiers(ctx);
      const friends = [];
      for (const r of rows) {
        const friend = await userRowById(ctx, r.friendId);
        if (friend && !friend.bannedAt)
          friends.push(await personEntry(ctx, friend, tiers));
      }
      friends.sort((a, b) => b.points - a.points);
      return { ok: true, myCode: user.linkCode, friends };
    }
  }),
  addFriend: defineAction({
    description: "Sends a friend invitation by the other student's personal friend code (the account's link code). The friendship is NOT created at once: a pending friend_requests row is written and the other student is notified (kind 'friend', ref friendreq:<id>, with the request id in the meta) so they can accept or decline from the notification center or the friends tab \u2014 outcome 'invited'. If the other student had already invited the caller, their pending invitation is accepted instead and the two become friends immediately \u2014 outcome 'friends'. Inviting/accepting awards NO points, ever (the owner's anti-farming rule). Errors: 'unauthorized', 'user_not_found', 'cannot_add_self', 'already_friends', 'already_invited'.",
    request: object({
      token: tokenField,
      code: string2().trim().min(4).max(20),
      today: string2().regex(/^\d{4}-\d{2}-\d{2}$/)
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      pointsAwarded: number2(),
      outcome: _enum(["invited", "friends"]).nullable(),
      friend: personEntrySchema.nullable()
    }),
    async handler(ctx, args) {
      const fail = { ok: false, pointsAwarded: 0, outcome: null, friend: null };
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ...fail, error: "unauthorized" };
      const db = ctx.db();
      const rows = await db.select().from(users).where(eq(users.linkCode, args.code.trim().toUpperCase())).limit(1);
      const target = rows[0];
      if (!target || target.bannedAt)
        return { ...fail, error: "user_not_found" };
      if (target.id === user.id)
        return { ...fail, error: "cannot_add_self" };
      if (await areFriends(ctx, user.id, target.id))
        return { ...fail, error: "already_friends" };
      const tiers = await allTimeRankTiers(ctx);
      const incomingPending = await db.select().from(friendRequests).where(and(eq(friendRequests.fromUserId, target.id), eq(friendRequests.toUserId, user.id), eq(friendRequests.status, "pending"))).limit(1);
      if (incomingPending[0]) {
        await db.update(friendRequests).set({ status: "accepted" }).where(eq(friendRequests.id, incomingPending[0].id));
        await db.insert(friendships).values([
          { userId: user.id, friendId: target.id },
          { userId: target.id, friendId: user.id }
        ]);
        await notify(ctx, target.id, "friend", `friendaccepted:${incomingPending[0].id}`, { name: user.name });
        ctx.invalidateQueries();
        return {
          ok: true,
          error: null,
          pointsAwarded: 0,
          outcome: "friends",
          friend: await personEntry(ctx, target, tiers)
        };
      }
      const outgoingPending = await db.select({ id: friendRequests.id }).from(friendRequests).where(and(eq(friendRequests.fromUserId, user.id), eq(friendRequests.toUserId, target.id), eq(friendRequests.status, "pending"))).limit(1);
      if (outgoingPending[0])
        return { ...fail, error: "already_invited" };
      const inserted = await db.insert(friendRequests).values({ fromUserId: user.id, toUserId: target.id }).returning({ id: friendRequests.id });
      const req = inserted[0];
      if (!req)
        return { ...fail, error: "server_error" };
      await notify(ctx, target.id, "friend", `friendreq:${req.id}`, {
        name: user.name,
        requestId: String(req.id)
      });
      ctx.invalidateQueries();
      return {
        ok: true,
        error: null,
        pointsAwarded: 0,
        outcome: "invited",
        friend: await personEntry(ctx, target, tiers)
      };
    }
  }),
  getFriendRequests: defineAction({
    description: "Returns the signed-in student's pending friend invitations: incoming ones (who invited me, with their person entry and the request id, to accept or decline) and outgoing ones (whom I invited and have not answered yet, cancellable).",
    request: object({ token: tokenField }),
    response: object({
      ok: boolean2(),
      incoming: array(object({ requestId: number2(), person: personEntrySchema, createdAt: string2() })),
      outgoing: array(object({ requestId: number2(), person: personEntrySchema, createdAt: string2() }))
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, incoming: [], outgoing: [] };
      const db = ctx.db();
      const tiers = await allTimeRankTiers(ctx);
      const inRows = await db.select().from(friendRequests).where(and(eq(friendRequests.toUserId, user.id), eq(friendRequests.status, "pending"))).orderBy(desc(friendRequests.id));
      const outRows = await db.select().from(friendRequests).where(and(eq(friendRequests.fromUserId, user.id), eq(friendRequests.status, "pending"))).orderBy(desc(friendRequests.id));
      const incoming = [];
      for (const r of inRows) {
        const from = await userRowById(ctx, r.fromUserId);
        if (from && !from.bannedAt) {
          incoming.push({ requestId: r.id, person: await personEntry(ctx, from, tiers), createdAt: r.createdAt.toISOString() });
        }
      }
      const outgoing = [];
      for (const r of outRows) {
        const to = await userRowById(ctx, r.toUserId);
        if (to && !to.bannedAt) {
          outgoing.push({ requestId: r.id, person: await personEntry(ctx, to, tiers), createdAt: r.createdAt.toISOString() });
        }
      }
      return { ok: true, incoming, outgoing };
    }
  }),
  respondFriendRequest: defineAction({
    description: "Accepts or declines a pending friend invitation addressed to the signed-in student. Accepting writes the mutual friendship rows and notifies the sender that their invitation was accepted; declining just closes the request (the sender may invite again later). Errors: 'unauthorized', 'not_found', 'not_pending'.",
    request: object({
      token: tokenField,
      requestId: number2().int().positive(),
      accept: boolean2()
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized" };
      const db = ctx.db();
      const rows = await db.select().from(friendRequests).where(eq(friendRequests.id, args.requestId)).limit(1);
      const req = rows[0];
      if (!req || req.toUserId !== user.id)
        return { ok: false, error: "not_found" };
      if (req.status !== "pending")
        return { ok: false, error: "not_pending" };
      if (!args.accept) {
        await db.update(friendRequests).set({ status: "declined" }).where(eq(friendRequests.id, req.id));
        ctx.invalidateQueries();
        return { ok: true, error: null };
      }
      await db.update(friendRequests).set({ status: "accepted" }).where(eq(friendRequests.id, req.id));
      if (!await areFriends(ctx, user.id, req.fromUserId)) {
        await db.insert(friendships).values([
          { userId: user.id, friendId: req.fromUserId },
          { userId: req.fromUserId, friendId: user.id }
        ]);
      }
      await notify(ctx, req.fromUserId, "friend", `friendaccepted:${req.id}`, { name: user.name });
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  cancelFriendRequest: defineAction({
    description: "Cancels a still-pending friend invitation the signed-in student sent (withdraws it before the other student answers). Errors: 'unauthorized', 'not_found', 'not_pending'.",
    request: object({ token: tokenField, requestId: number2().int().positive() }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized" };
      const db = ctx.db();
      const rows = await db.select().from(friendRequests).where(eq(friendRequests.id, args.requestId)).limit(1);
      const req = rows[0];
      if (!req || req.fromUserId !== user.id)
        return { ok: false, error: "not_found" };
      if (req.status !== "pending")
        return { ok: false, error: "not_pending" };
      await db.update(friendRequests).set({ status: "cancelled" }).where(eq(friendRequests.id, req.id));
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  removeFriend: defineAction({
    description: "Removes a friend from the signed-in student's friends list (both directions). Past challenge and match history is kept.",
    request: object({ token: tokenField, friendId: number2().int().positive() }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized" };
      const db = ctx.db();
      await db.delete(friendships).where(or(and(eq(friendships.userId, user.id), eq(friendships.friendId, args.friendId)), and(eq(friendships.userId, args.friendId), eq(friendships.friendId, user.id))));
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  sendChallenge: defineAction({
    description: "Challenges a friend directly to a game: creates a waiting live duel on the given bank (kind 'duel'), a waiting online board-game match (kind 'board'), or a waiting live word race (kind 'wordrace') and invites exactly that friend to it \u2014 no code sharing needed. The friend accepts from their challenges list and is joined into the game at once. Errors: 'unauthorized', 'not_friends'.",
    request: object({
      token: string2().min(10).max(120),
      friendId: number2().int().positive(),
      kind: _enum(["duel", "board", "wordrace"]),
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/).optional(),
      game: _enum(BOARD_GAME_TYPES).optional()
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      challengeId: number2().nullable(),
      duelId: number2().nullable(),
      matchId: number2().nullable(),
      raceId: number2().nullable()
    }),
    async handler(ctx, args) {
      const fail = { ok: false, challengeId: null, duelId: null, matchId: null, raceId: null };
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ...fail, error: "unauthorized" };
      if (!await areFriends(ctx, user.id, args.friendId))
        return { ...fail, error: "not_friends" };
      const db = ctx.db();
      if (args.kind === "duel") {
        if (!args.bankId)
          return { ...fail, error: "bank_required" };
        await db.update(duels).set({ status: "cancelled" }).where(and(eq(duels.hostUserId, user.id), eq(duels.status, "waiting")));
        const grade = args.bankId.split("-")[0] ?? "";
        const subject = args.bankId.split("-").slice(1).join("-");
        const stage = grade.replace(/[0-9]/g, "");
        const seedBytes = new Uint8Array(4);
        crypto.getRandomValues(seedBytes);
        const seed = (seedBytes[0] << 24 | seedBytes[1] << 16 | seedBytes[2] << 8 | seedBytes[3]) >>> 0;
        const code = await makeDuelCode(ctx);
        const inserted = await db.insert(duels).values({ code, bankId: args.bankId, stage, grade, subject, seed, hostUserId: user.id }).returning({ id: duels.id });
        const row = inserted[0];
        if (!row)
          return { ...fail, error: "server_error" };
        const ch = await db.insert(gameChallenges).values({ fromUserId: user.id, toUserId: args.friendId, kind: "duel", refId: row.id }).returning({ id: gameChallenges.id });
        if (ch[0]) {
          await notify(ctx, args.friendId, "challenge", `challenge:${ch[0].id}`, { name: user.name, gameKind: "duel" });
        }
        ctx.invalidateQueries();
        return { ok: true, error: null, challengeId: ch[0]?.id ?? null, duelId: row.id, matchId: null, raceId: null };
      }
      if (args.kind === "wordrace") {
        await db.update(wordRaces).set({ status: "cancelled" }).where(and(eq(wordRaces.hostUserId, user.id), eq(wordRaces.status, "waiting")));
        const code = await makeWordRaceCode(ctx);
        const inserted = await db.insert(wordRaces).values({ code, seed: randomRaceSeed(), visibility: "code", hostUserId: user.id }).returning({ id: wordRaces.id });
        const row = inserted[0];
        if (!row)
          return { ...fail, error: "server_error" };
        const ch = await db.insert(gameChallenges).values({ fromUserId: user.id, toUserId: args.friendId, kind: "wordrace", refId: row.id }).returning({ id: gameChallenges.id });
        if (ch[0]) {
          await notify(ctx, args.friendId, "challenge", `challenge:${ch[0].id}`, { name: user.name, gameKind: "wordrace" });
        }
        ctx.invalidateQueries();
        return { ok: true, error: null, challengeId: ch[0]?.id ?? null, duelId: null, matchId: null, raceId: row.id };
      }
      if (!args.game)
        return { ...fail, error: "game_required" };
      await db.update(boardMatches).set({ status: "cancelled" }).where(and(eq(boardMatches.hostUserId, user.id), eq(boardMatches.status, "waiting")));
      const code = await makeBoardCode(ctx);
      const inserted = await db.insert(boardMatches).values({ code, game: args.game, hostUserId: user.id, visibility: "code" }).returning({ id: boardMatches.id });
      const row = inserted[0];
      if (!row)
        return { ...fail, error: "server_error" };
      const ch = await db.insert(gameChallenges).values({ fromUserId: user.id, toUserId: args.friendId, kind: "board", refId: row.id }).returning({ id: gameChallenges.id });
      if (ch[0]) {
        await notify(ctx, args.friendId, "challenge", `challenge:${ch[0].id}`, { name: user.name, gameKind: "board" });
      }
      ctx.invalidateQueries();
      return { ok: true, error: null, challengeId: ch[0]?.id ?? null, duelId: null, matchId: row.id, raceId: null };
    }
  }),
  getChallenges: defineAction({
    description: "Returns the signed-in student's pending game challenges: incoming ones from friends (with the friend's name/avatar and what game they challenge to) and outgoing ones still waiting for the friend to accept. Challenges whose underlying duel/match already started or was cancelled are swept closed first.",
    request: object({ token: tokenField }),
    response: object({
      ok: boolean2(),
      incoming: array(object({
        id: number2(),
        kind: _enum(["duel", "board", "wordrace"]),
        game: _enum(BOARD_GAME_TYPES).nullable(),
        bankId: string2().nullable(),
        subject: string2().nullable(),
        grade: string2().nullable(),
        from: personEntrySchema,
        createdAt: string2()
      })),
      outgoing: array(object({
        id: number2(),
        kind: _enum(["duel", "board", "wordrace"]),
        game: _enum(BOARD_GAME_TYPES).nullable(),
        bankId: string2().nullable(),
        subject: string2().nullable(),
        grade: string2().nullable(),
        to: personEntrySchema,
        createdAt: string2()
      }))
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, incoming: [], outgoing: [] };
      await sweepChallenges(ctx);
      const db = ctx.db();
      const tiers = await allTimeRankTiers(ctx);
      const incomingRows = await db.select().from(gameChallenges).where(and(eq(gameChallenges.toUserId, user.id), eq(gameChallenges.status, "pending"))).orderBy(desc(gameChallenges.id));
      const outgoingRows = await db.select().from(gameChallenges).where(and(eq(gameChallenges.fromUserId, user.id), eq(gameChallenges.status, "pending"))).orderBy(desc(gameChallenges.id));
      const describe = async (c) => {
        let game = null;
        let bankId = null;
        let subject = null;
        let grade = null;
        if (c.kind === "duel") {
          const rows = await db.select().from(duels).where(eq(duels.id, c.refId)).limit(1);
          if (rows[0]) {
            bankId = rows[0].bankId;
            subject = rows[0].subject;
            grade = rows[0].grade;
          }
        } else if (c.kind === "wordrace") {} else {
          const rows = await db.select().from(boardMatches).where(eq(boardMatches.id, c.refId)).limit(1);
          if (rows[0])
            game = rows[0].game;
        }
        return { game, bankId, subject, grade };
      };
      const incoming = [];
      for (const c of incomingRows) {
        const from = await userRowById(ctx, c.fromUserId);
        if (!from)
          continue;
        incoming.push({
          id: c.id,
          kind: c.kind,
          ...await describe(c),
          from: await personEntry(ctx, from, tiers),
          createdAt: c.createdAt.toISOString()
        });
      }
      const outgoing = [];
      for (const c of outgoingRows) {
        const to = await userRowById(ctx, c.toUserId);
        if (!to)
          continue;
        outgoing.push({
          id: c.id,
          kind: c.kind,
          ...await describe(c),
          to: await personEntry(ctx, to, tiers),
          createdAt: c.createdAt.toISOString()
        });
      }
      return { ok: true, incoming, outgoing };
    }
  }),
  respondChallenge: defineAction({
    description: "Accepts or declines a pending game challenge from a friend. Accepting joins the student into the waiting duel / board match / word race at once (it becomes active) and returns its id so the client can open the game room; declining cancels the underlying waiting game.",
    request: object({
      token: string2().min(10).max(120),
      challengeId: number2().int().positive(),
      accept: boolean2()
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      duelId: number2().nullable(),
      matchId: number2().nullable(),
      raceId: number2().nullable(),
      game: _enum(BOARD_GAME_TYPES).nullable()
    }),
    async handler(ctx, args) {
      const fail = { ok: false, duelId: null, matchId: null, raceId: null, game: null };
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ...fail, error: "unauthorized" };
      const db = ctx.db();
      const rows = await db.select().from(gameChallenges).where(eq(gameChallenges.id, args.challengeId)).limit(1);
      const challenge = rows[0];
      if (!challenge || challenge.toUserId !== user.id || challenge.status !== "pending") {
        return { ...fail, error: "challenge_not_found" };
      }
      if (!args.accept) {
        await db.update(gameChallenges).set({ status: "declined" }).where(eq(gameChallenges.id, challenge.id));
        if (challenge.kind === "duel") {
          await db.update(duels).set({ status: "cancelled" }).where(and(eq(duels.id, challenge.refId), eq(duels.status, "waiting")));
        } else if (challenge.kind === "wordrace") {
          await db.update(wordRaces).set({ status: "cancelled" }).where(and(eq(wordRaces.id, challenge.refId), eq(wordRaces.status, "waiting")));
        } else {
          await db.update(boardMatches).set({ status: "cancelled" }).where(and(eq(boardMatches.id, challenge.refId), eq(boardMatches.status, "waiting")));
        }
        ctx.invalidateQueries();
        return { ok: true, error: null, duelId: null, matchId: null, raceId: null, game: null };
      }
      if (challenge.kind === "duel") {
        const duelRows = await db.select().from(duels).where(eq(duels.id, challenge.refId)).limit(1);
        const duel = duelRows[0];
        if (!duel || duel.status !== "waiting" || duel.guestUserId !== null) {
          await db.update(gameChallenges).set({ status: "cancelled" }).where(eq(gameChallenges.id, challenge.id));
          return { ...fail, error: "challenge_expired" };
        }
        await db.update(duels).set({ guestUserId: user.id, status: "active", startedAt: new Date }).where(eq(duels.id, duel.id));
        await db.update(gameChallenges).set({ status: "accepted" }).where(eq(gameChallenges.id, challenge.id));
        ctx.invalidateQueries();
        return { ok: true, error: null, duelId: duel.id, matchId: null, raceId: null, game: null };
      }
      if (challenge.kind === "wordrace") {
        const raceRows = await db.select().from(wordRaces).where(eq(wordRaces.id, challenge.refId)).limit(1);
        const race = raceRows[0];
        if (!race || race.status !== "waiting" || race.guestUserId !== null) {
          await db.update(gameChallenges).set({ status: "cancelled" }).where(eq(gameChallenges.id, challenge.id));
          return { ...fail, error: "challenge_expired" };
        }
        await db.update(wordRaces).set({ guestUserId: user.id, status: "active", startedAt: new Date }).where(eq(wordRaces.id, race.id));
        await db.update(gameChallenges).set({ status: "accepted" }).where(eq(gameChallenges.id, challenge.id));
        ctx.invalidateQueries();
        return { ok: true, error: null, duelId: null, matchId: null, raceId: race.id, game: null };
      }
      const matchRows = await db.select().from(boardMatches).where(eq(boardMatches.id, challenge.refId)).limit(1);
      const match = matchRows[0];
      if (!match || match.status !== "waiting" || match.guestUserId !== null) {
        await db.update(gameChallenges).set({ status: "cancelled" }).where(eq(gameChallenges.id, challenge.id));
        return { ...fail, error: "challenge_expired" };
      }
      const now = new Date;
      await db.update(boardMatches).set({ guestUserId: user.id, status: "active", startedAt: now, updatedAt: now }).where(eq(boardMatches.id, match.id));
      await db.update(gameChallenges).set({ status: "accepted" }).where(eq(gameChallenges.id, challenge.id));
      ctx.invalidateQueries();
      return { ok: true, error: null, duelId: null, matchId: match.id, raceId: null, game: match.game };
    }
  }),
  getTeams: defineAction({
    description: "Returns the teams state for the signed-in student: their own team (members with each member's weekly points, rank tier and level, and the team's weekly total), and the weekly team leaderboard \u2014 every team's score is the sum of its members' weekly league points (game points + 2 per correct exam answer that week). Also lists joinable teams with member counts.",
    request: object({
      token: tokenField,
      today: string2().regex(/^\d{4}-\d{2}-\d{2}$/)
    }),
    response: object({
      ok: boolean2(),
      myTeam: object({
        id: number2(),
        name: string2(),
        code: string2(),
        isOwner: boolean2(),
        weeklyPoints: number2(),
        rank: number2(),
        members: array(personEntrySchema.extend({ weeklyPoints: number2(), isMe: boolean2(), isOwner: boolean2() }))
      }).nullable(),
      leaderboard: array(object({
        teamId: number2(),
        name: string2(),
        memberCount: number2(),
        weeklyPoints: number2(),
        isMine: boolean2()
      })),
      joinable: array(object({ teamId: number2(), name: string2(), memberCount: number2(), weeklyPoints: number2() }))
    }),
    async handler(ctx, args) {
      const empty = { ok: false, myTeam: null, leaderboard: [], joinable: [] };
      const user = await userForToken(ctx, args.token);
      if (!user)
        return empty;
      const db = ctx.db();
      const weekStart = leagueWeekStart(args.today);
      const weekEnd = shiftLocalDate(weekStart, 6);
      const standings = await leagueStandings(ctx, weekStart, weekEnd);
      const weeklyByUser = new Map(standings.map((s) => [s.userId, s.points]));
      const teamRows = await db.select().from(teams);
      const memberRows = await db.select().from(teamMembers);
      const membersByTeam = new Map;
      for (const m of memberRows) {
        const list = membersByTeam.get(m.teamId) ?? [];
        list.push(m.userId);
        membersByTeam.set(m.teamId, list);
      }
      const teamWeekly = (teamId) => (membersByTeam.get(teamId) ?? []).reduce((s, uid) => s + (weeklyByUser.get(uid) ?? 0), 0);
      const ranked = teamRows.map((t) => ({
        teamId: t.id,
        name: t.name,
        memberCount: (membersByTeam.get(t.id) ?? []).length,
        weeklyPoints: teamWeekly(t.id)
      })).sort((a, b) => b.weeklyPoints - a.weeklyPoints || b.memberCount - a.memberCount || a.teamId - b.teamId);
      const myMembership = memberRows.find((m) => m.userId === user.id);
      let myTeam = null;
      if (myMembership) {
        const team = teamRows.find((t) => t.id === myMembership.teamId);
        if (team) {
          const tiers = await allTimeRankTiers(ctx);
          const memberEntries = [];
          for (const uid of membersByTeam.get(team.id) ?? []) {
            const row = await userRowById(ctx, uid);
            if (!row)
              continue;
            const entry = await personEntry(ctx, row, tiers);
            memberEntries.push({
              ...entry,
              weeklyPoints: weeklyByUser.get(uid) ?? 0,
              isMe: uid === user.id,
              isOwner: uid === team.ownerUserId
            });
          }
          memberEntries.sort((a, b) => b.weeklyPoints - a.weeklyPoints);
          myTeam = {
            id: team.id,
            name: team.name,
            code: team.code,
            isOwner: team.ownerUserId === user.id,
            weeklyPoints: teamWeekly(team.id),
            rank: ranked.findIndex((r) => r.teamId === team.id) + 1,
            members: memberEntries
          };
        }
      }
      return {
        ok: true,
        myTeam,
        leaderboard: ranked.slice(0, 10).map((r) => ({ ...r, isMine: myMembership?.teamId === r.teamId })),
        joinable: ranked.map((r) => ({ teamId: r.teamId, name: r.name, memberCount: r.memberCount, weeklyPoints: r.weeklyPoints }))
      };
    }
  }),
  createTeam: defineAction({
    description: "Creates a team owned by the signed-in student (who becomes its first member) and returns its shareable join code. A student can belong to one team at a time. Errors: 'unauthorized', 'already_in_team', 'invalid_name'.",
    request: object({
      token: tokenField,
      name: string2().trim().min(2).max(30)
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), teamId: number2().nullable(), code: string2().nullable() }),
    async handler(ctx, args) {
      const fail = { ok: false, teamId: null, code: null };
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ...fail, error: "unauthorized" };
      const db = ctx.db();
      const existing = await db.select({ id: teamMembers.id }).from(teamMembers).where(eq(teamMembers.userId, user.id)).limit(1);
      if (existing[0])
        return { ...fail, error: "already_in_team" };
      const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
      let code = "";
      for (let attempt = 0;attempt < 12; attempt++) {
        const bytes = new Uint8Array(6);
        crypto.getRandomValues(bytes);
        code = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
        const clash = await db.select({ id: teams.id }).from(teams).where(eq(teams.code, code)).limit(1);
        if (!clash[0])
          break;
      }
      const inserted = await db.insert(teams).values({ name: args.name, code, ownerUserId: user.id }).returning({ id: teams.id });
      const row = inserted[0];
      if (!row)
        return { ...fail, error: "server_error" };
      await db.insert(teamMembers).values({ teamId: row.id, userId: user.id });
      ctx.invalidateQueries();
      return { ok: true, error: null, teamId: row.id, code };
    }
  }),
  joinTeam: defineAction({
    description: "Joins a team by its shareable code. A student can belong to one team at a time. Errors: 'unauthorized', 'team_not_found', 'already_in_team'.",
    request: object({
      token: tokenField,
      code: string2().trim().min(4).max(12)
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), teamId: number2().nullable(), teamName: string2().nullable() }),
    async handler(ctx, args) {
      const fail = { ok: false, teamId: null, teamName: null };
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ...fail, error: "unauthorized" };
      const db = ctx.db();
      const existing = await db.select({ id: teamMembers.id }).from(teamMembers).where(eq(teamMembers.userId, user.id)).limit(1);
      if (existing[0])
        return { ...fail, error: "already_in_team" };
      const rows = await db.select().from(teams).where(eq(teams.code, args.code.trim().toUpperCase())).limit(1);
      const team = rows[0];
      if (!team)
        return { ...fail, error: "team_not_found" };
      const priorMembers = await db.select({ userId: teamMembers.userId }).from(teamMembers).where(eq(teamMembers.teamId, team.id));
      await db.insert(teamMembers).values({ teamId: team.id, userId: user.id });
      for (const m of priorMembers) {
        await notify(ctx, m.userId, "team", `teamjoin:${team.id}:${user.id}`, { name: user.name, teamName: team.name });
      }
      ctx.invalidateQueries();
      return { ok: true, error: null, teamId: team.id, teamName: team.name };
    }
  }),
  leaveTeam: defineAction({
    description: "Leaves the signed-in student's current team. If the owner leaves, ownership passes to the longest-standing remaining member; a team left empty is deleted.",
    request: object({ token: tokenField }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized" };
      const db = ctx.db();
      const mine = await db.select().from(teamMembers).where(eq(teamMembers.userId, user.id)).limit(1);
      const membership = mine[0];
      if (!membership)
        return { ok: false, error: "not_in_team" };
      await db.delete(teamMembers).where(eq(teamMembers.id, membership.id));
      const teamRows = await db.select().from(teams).where(eq(teams.id, membership.teamId)).limit(1);
      const team = teamRows[0];
      if (team && team.ownerUserId === user.id) {
        const remaining = await db.select().from(teamMembers).where(eq(teamMembers.teamId, team.id)).orderBy(asc(teamMembers.id));
        if (remaining[0]) {
          await db.update(teams).set({ ownerUserId: remaining[0].userId }).where(eq(teams.id, team.id));
        } else {
          await db.delete(teams).where(eq(teams.id, team.id));
        }
      }
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  getNotifications: defineAction({
    description: "Returns the signed-in student's notification center: the newest 50 notifications (friend challenges, tournament pairings and championships, new friends, teammates joining, a waiting daily reward, quests ready to claim, certificates earned, a seasonal challenge opening) plus the unread count for the bell badge. State-derived notifications are materialized on read, deduped so each event notifies once.",
    request: object({
      token: tokenField,
      today: string2().regex(/^\d{4}-\d{2}-\d{2}$/)
    }),
    response: object({
      ok: boolean2(),
      unread: number2(),
      items: array(object({
        id: number2(),
        kind: _enum(["challenge", "tournament", "reward", "quest", "friend", "team", "season", "certificate", "announcement"]),
        ref: string2(),
        meta: record(string2(), string2()),
        read: boolean2(),
        createdAt: string2()
      }))
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, unread: 0, items: [] };
      await ensureStateNotifications(ctx, user, args.today);
      const db = ctx.db();
      const rows = await db.select().from(notifications).where(eq(notifications.userId, user.id)).orderBy(desc(notifications.id)).limit(50);
      const parsedRows = rows.map((r) => {
        let meta = {};
        try {
          const parsed = JSON.parse(r.meta);
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            meta = Object.fromEntries(Object.entries(parsed).map(([k, v]) => [k, String(v)]));
          }
        } catch {
          meta = {};
        }
        return { row: r, meta };
      });
      const requestIds = parsedRows.filter((p) => p.row.kind === "friend" && p.meta.requestId).map((p) => Number(p.meta.requestId)).filter((n) => Number.isInteger(n) && n > 0);
      if (requestIds.length > 0) {
        const reqRows = await db.select({ id: friendRequests.id, status: friendRequests.status }).from(friendRequests).where(inArray(friendRequests.id, requestIds));
        const statusById = new Map(reqRows.map((r) => [r.id, r.status]));
        for (const p of parsedRows) {
          const rid = Number(p.meta.requestId ?? 0);
          const status = statusById.get(rid);
          if (status)
            p.meta.requestStatus = status;
        }
      }
      return {
        ok: true,
        unread: rows.filter((r) => r.readAt === null).length,
        items: parsedRows.map(({ row: r, meta }) => ({
          id: r.id,
          kind: r.kind,
          ref: r.ref,
          meta,
          read: r.readAt !== null,
          createdAt: r.createdAt.toISOString()
        }))
      };
    }
  }),
  markNotificationsRead: defineAction({
    description: "Marks all of the signed-in student's notifications as read (called when the notification center is opened, so the bell badge clears).",
    request: object({ token: tokenField }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false };
      const db = ctx.db();
      await db.update(notifications).set({ readAt: new Date }).where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  getSeason: defineAction({
    description: "Returns the seasonal-challenges state for the signed-in student: the currently active season (back-to-school, mid-year exams, Ramadan, final exams) with its four tasks' live progress computed from the student's own activity inside the season window and each task's claim state, the next upcoming season with the days until it starts when none is active, and every seasonal certificate the student has earned in past seasons.",
    request: object({
      token: tokenField,
      today: string2().regex(/^\d{4}-\d{2}-\d{2}$/)
    }),
    response: object({
      ok: boolean2(),
      active: object({
        id: string2(),
        key: _enum(["school", "midyear", "ramadan", "final"]),
        start: string2(),
        end: string2(),
        daysLeft: number2()
      }).nullable(),
      next: object({
        id: string2(),
        key: _enum(["school", "midyear", "ramadan", "final"]),
        start: string2(),
        end: string2(),
        daysUntil: number2()
      }).nullable(),
      tasks: array(object({
        id: string2(),
        target: number2(),
        reward: number2(),
        progress: number2(),
        claimed: boolean2()
      })),
      allDone: boolean2(),
      certClaimed: boolean2(),
      certs: array(object({ seasonId: string2(), serial: number2(), createdAt: string2() }))
    }),
    async handler(ctx, args) {
      const empty = { ok: false, active: null, next: null, tasks: [], allDone: false, certClaimed: false, certs: [] };
      const user = await userForToken(ctx, args.token);
      if (!user)
        return empty;
      const db = ctx.db();
      const { active, next } = seasonFor(args.today);
      const certRows = await db.select().from(certificates).where(eq(certificates.userId, user.id)).orderBy(desc(certificates.id));
      const certs = certRows.filter((r) => r.kind.startsWith("season:")).map((r) => ({ seasonId: r.kind.slice("season:".length), serial: r.id, createdAt: r.createdAt.toISOString() }));
      let tasks = [];
      let allDone = false;
      let certClaimed = false;
      if (active) {
        const progress = await seasonProgressMap(ctx, user.id, active.start, active.end < args.today ? active.end : args.today);
        const claimRows = await db.select({ ref: gameResults.ref }).from(gameResults).where(and(eq(gameResults.userId, user.id), eq(gameResults.gameType, "season")));
        const claimedRefs = new Set(claimRows.map((r) => r.ref));
        tasks = SEASON_TASK_DEFS.map((def) => ({
          id: def.id,
          target: def.target,
          reward: def.reward,
          progress: Math.min(progress.get(def.id) ?? 0, def.target),
          claimed: claimedRefs.has(`season:${active.id}:${def.id}`)
        }));
        allDone = tasks.every((tk) => tk.progress >= tk.target);
        certClaimed = certs.some((c) => c.seasonId === active.id);
      }
      return {
        ok: true,
        active: active ? { id: active.id, key: active.key, start: active.start, end: active.end, daysLeft: daysBetween(args.today, active.end) } : null,
        next: next ? { id: next.id, key: next.key, start: next.start, end: next.end, daysUntil: daysBetween(args.today, next.start) } : null,
        tasks,
        allDone,
        certClaimed,
        certs
      };
    }
  }),
  claimSeasonTask: defineAction({
    description: "Claims one completed seasonal task's point reward. The server recomputes the task's progress from the student's real activity inside the active season's window; the reward lands in the shared points pool exactly once per task per season (dedupe ref). Errors: 'unauthorized', 'no_active_season', 'task_not_found', 'task_incomplete', 'already_claimed'.",
    request: object({
      token: tokenField,
      taskId: string2().min(1).max(30),
      today: string2().regex(/^\d{4}-\d{2}-\d{2}$/)
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), pointsAwarded: number2() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", pointsAwarded: 0 };
      const { active } = seasonFor(args.today);
      if (!active)
        return { ok: false, error: "no_active_season", pointsAwarded: 0 };
      const def = SEASON_TASK_DEFS.find((d) => d.id === args.taskId);
      if (!def)
        return { ok: false, error: "task_not_found", pointsAwarded: 0 };
      const progress = await seasonProgressMap(ctx, user.id, active.start, args.today);
      if ((progress.get(def.id) ?? 0) < def.target)
        return { ok: false, error: "task_incomplete", pointsAwarded: 0 };
      const db = ctx.db();
      const ref = `season:${active.id}:${def.id}`;
      const existing = await db.select({ id: gameResults.id }).from(gameResults).where(and(eq(gameResults.userId, user.id), eq(gameResults.ref, ref))).limit(1);
      if (existing[0])
        return { ok: false, error: "already_claimed", pointsAwarded: 0 };
      await insertPoolRow(ctx, user, {
        gameType: "season",
        points: def.reward,
        ref,
        bankId: "season",
        subject: "season",
        localDate: args.today
      });
      ctx.invalidateQueries();
      return { ok: true, error: null, pointsAwarded: def.reward };
    }
  }),
  claimSeasonCertificate: defineAction({
    description: "Awards the active season's exclusive certificate once the student has completed all four seasonal tasks. The certificate exists only inside its season: it is written as a certificates row with kind 'season:<seasonId>' and can never be claimed after the season ends. Errors: 'unauthorized', 'no_active_season', 'season_incomplete', 'already_claimed'.",
    request: object({
      token: tokenField,
      today: string2().regex(/^\d{4}-\d{2}-\d{2}$/)
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), serial: number2().nullable() }),
    async handler(ctx, args) {
      const fail = { ok: false, serial: null };
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ...fail, error: "unauthorized" };
      const { active } = seasonFor(args.today);
      if (!active)
        return { ...fail, error: "no_active_season" };
      const progress = await seasonProgressMap(ctx, user.id, active.start, args.today);
      const allDone = SEASON_TASK_DEFS.every((def) => (progress.get(def.id) ?? 0) >= def.target);
      if (!allDone)
        return { ...fail, error: "season_incomplete" };
      const db = ctx.db();
      const kind = `season:${active.id}`;
      const existing = await db.select({ id: certificates.id }).from(certificates).where(and(eq(certificates.userId, user.id), eq(certificates.kind, kind))).limit(1);
      if (existing[0])
        return { ...fail, error: "already_claimed" };
      const inserted = await db.insert(certificates).values({ userId: user.id, kind }).returning({ id: certificates.id });
      ctx.invalidateQueries();
      return { ok: true, error: null, serial: inserted[0]?.id ?? null };
    }
  }),
  getTournament: defineAction({
    description: "Returns the current week's knockout tournament after settling it (finishing completed matches, pairing free entrants, crowning a champion when one student remains): the entrants with their win/elimination/champion state, all matches with both players' scores and progress, the caller's own entry state and their open match id, and the week's champion when decided. A finished previous week can be viewed by passing its Monday as `weekStart`.",
    request: object({
      token: tokenField,
      today: string2().regex(/^\d{4}-\d{2}-\d{2}$/),
      weekStart: string2().regex(/^\d{4}-\d{2}-\d{2}$/).optional()
    }),
    response: object({
      ok: boolean2(),
      weekStart: string2(),
      weekEnd: string2(),
      isCurrentWeek: boolean2(),
      joined: boolean2(),
      myState: _enum(["none", "playing", "eliminated", "champion"]).nullable(),
      myMatchId: number2().nullable(),
      champion: personEntrySchema.nullable(),
      entries: array(personEntrySchema.extend({ wins: number2(), eliminated: boolean2(), champion: boolean2(), isMe: boolean2() })),
      matches: array(object({
        id: number2(),
        round: number2(),
        bankId: string2(),
        subject: string2(),
        grade: string2(),
        status: _enum(["active", "finished"]),
        a: object({ userId: number2(), name: string2(), avatarPreset: string2().nullable(), avatarUrl: string2().nullable(), score: number2(), correct: number2(), answered: number2() }),
        b: object({ userId: number2(), name: string2(), avatarPreset: string2().nullable(), avatarUrl: string2().nullable(), score: number2(), correct: number2(), answered: number2() }),
        winnerUserId: number2().nullable(),
        isMine: boolean2()
      }))
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      const currentWeek = leagueWeekStart(args.today);
      const weekStart = args.weekStart ?? currentWeek;
      const weekEnd = shiftLocalDate(weekStart, 6);
      const empty = {
        ok: false,
        weekStart,
        weekEnd,
        isCurrentWeek: weekStart === currentWeek,
        joined: false,
        myState: null,
        myMatchId: null,
        champion: null,
        entries: [],
        matches: []
      };
      if (!user)
        return empty;
      if (weekStart === currentWeek)
        await settleTournament(ctx, weekStart, args.today);
      else if (args.today > weekEnd)
        await settleTournament(ctx, weekStart, args.today);
      const db = ctx.db();
      const tiers = await allTimeRankTiers(ctx);
      const entryRows = await db.select().from(tournamentEntries).where(eq(tournamentEntries.weekStart, weekStart)).orderBy(asc(tournamentEntries.id));
      const matchRows = await db.select().from(tournamentMatches).where(eq(tournamentMatches.weekStart, weekStart)).orderBy(asc(tournamentMatches.id));
      const entries = [];
      for (const e of entryRows) {
        const row = await userRowById(ctx, e.userId);
        if (!row)
          continue;
        entries.push({
          ...await personEntry(ctx, row, tiers),
          wins: e.wins,
          eliminated: e.eliminated === 1,
          champion: e.champion === 1,
          isMe: e.userId === user.id
        });
      }
      entries.sort((a, b) => Number(b.champion) - Number(a.champion) || b.wins - a.wins || b.points - a.points);
      const nameOf = async (uid) => {
        const row = await userRowById(ctx, uid);
        return {
          name: row?.name ?? "",
          avatarPreset: row?.avatarPreset ?? null,
          avatarUrl: row ? await avatarUrlFor(ctx, row) : null
        };
      };
      const matches = [];
      for (const m of matchRows) {
        const aInfo = await nameOf(m.aUserId);
        const bInfo = await nameOf(m.bUserId);
        matches.push({
          id: m.id,
          round: m.round,
          bankId: m.bankId,
          subject: m.bankId.split("-").slice(1).join("-"),
          grade: m.bankId.split("-")[0] ?? "",
          status: m.status,
          a: { userId: m.aUserId, name: aInfo.name, avatarPreset: aInfo.avatarPreset, avatarUrl: aInfo.avatarUrl, score: m.aScore, correct: m.aCorrect, answered: m.aAnswered },
          b: { userId: m.bUserId, name: bInfo.name, avatarPreset: bInfo.avatarPreset, avatarUrl: bInfo.avatarUrl, score: m.bScore, correct: m.bCorrect, answered: m.bAnswered },
          winnerUserId: m.winnerUserId,
          isMine: m.aUserId === user.id || m.bUserId === user.id
        });
      }
      const myEntry = entryRows.find((e) => e.userId === user.id);
      const champEntry = entryRows.find((e) => e.champion === 1);
      const champRow = champEntry ? await userRowById(ctx, champEntry.userId) : null;
      const myOpenMatch = matchRows.find((m) => m.status === "active" && (m.aUserId === user.id || m.bUserId === user.id));
      return {
        ok: true,
        weekStart,
        weekEnd,
        isCurrentWeek: weekStart === currentWeek,
        joined: myEntry !== undefined,
        myState: !myEntry ? "none" : myEntry.champion === 1 ? "champion" : myEntry.eliminated === 1 ? "eliminated" : "playing",
        myMatchId: myOpenMatch?.id ?? null,
        champion: champRow ? await personEntry(ctx, champRow, tiers) : null,
        entries,
        matches
      };
    }
  }),
  joinTournament: defineAction({
    description: "Enters the signed-in student into the current week's knockout tournament. Pairing into a first match happens as soon as another free entrant is available (settled on the next tournament read). Errors: 'unauthorized', 'already_joined'.",
    request: object({
      token: tokenField,
      today: string2().regex(/^\d{4}-\d{2}-\d{2}$/)
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized" };
      const db = ctx.db();
      const weekStart = leagueWeekStart(args.today);
      const existing = await db.select({ id: tournamentEntries.id }).from(tournamentEntries).where(and(eq(tournamentEntries.weekStart, weekStart), eq(tournamentEntries.userId, user.id))).limit(1);
      if (existing[0])
        return { ok: false, error: "already_joined" };
      await db.insert(tournamentEntries).values({ weekStart, userId: user.id });
      await settleTournament(ctx, weekStart, args.today);
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  getTournamentMatch: defineAction({
    description: "Returns one tournament match for a participant: both players' scores/progress, the shared 10 questions (text and options only \u2014 never the answers), the caller's own graded answers, and the winner once finished. Reading settles the week first, so a completed match is already advanced.",
    privileged: [PrivilegedContracts.sampleBank],
    request: object({
      token: string2().min(10).max(120),
      matchId: number2().int().positive(),
      today: string2().regex(/^\d{4}-\d{2}-\d{2}$/)
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      match: object({
        id: number2(),
        round: number2(),
        bankId: string2(),
        subject: string2(),
        grade: string2(),
        status: _enum(["active", "finished"]),
        me: object({ name: string2(), avatarPreset: string2().nullable(), avatarUrl: string2().nullable(), score: number2(), correct: number2(), answered: number2(), finished: boolean2() }),
        opponent: object({ name: string2(), avatarPreset: string2().nullable(), avatarUrl: string2().nullable(), score: number2(), correct: number2(), answered: number2(), finished: boolean2() }),
        winner: _enum(["me", "opponent"]).nullable(),
        questions: array(object({ q: string2(), options: array(string2()) })),
        myAnswers: array(object({ qIndex: number2(), chosen: number2(), correct: boolean2(), points: number2(), correctAnswer: number2() })),
        questionCount: number2(),
        questionSeconds: number2()
      }).nullable()
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", match: null };
      const db = ctx.db();
      const rows = await db.select().from(tournamentMatches).where(eq(tournamentMatches.id, args.matchId)).limit(1);
      const found = rows[0];
      if (!found || found.aUserId !== user.id && found.bUserId !== user.id) {
        return { ok: false, error: "match_not_found", match: null };
      }
      await settleTournament(ctx, found.weekStart, args.today);
      const freshRows = await db.select().from(tournamentMatches).where(eq(tournamentMatches.id, args.matchId)).limit(1);
      const match = freshRows[0] ?? found;
      const isA = match.aUserId === user.id;
      const opponentId = isA ? match.bUserId : match.aUserId;
      const opponentRow = await userRowById(ctx, opponentId);
      const questions = await sampleTournamentQuestions(ctx, match);
      const myAnswerRows = await db.select().from(tournamentAnswers).where(and(eq(tournamentAnswers.matchId, match.id), eq(tournamentAnswers.userId, user.id))).orderBy(asc(tournamentAnswers.qIndex));
      const meAnswered = isA ? match.aAnswered : match.bAnswered;
      const oppAnswered = isA ? match.bAnswered : match.aAnswered;
      return {
        ok: true,
        error: null,
        match: {
          id: match.id,
          round: match.round,
          bankId: match.bankId,
          subject: match.bankId.split("-").slice(1).join("-"),
          grade: match.bankId.split("-")[0] ?? "",
          status: match.status,
          me: {
            name: user.name,
            avatarPreset: user.avatarPreset,
            avatarUrl: await avatarUrlFor(ctx, user),
            score: isA ? match.aScore : match.bScore,
            correct: isA ? match.aCorrect : match.bCorrect,
            answered: meAnswered,
            finished: meAnswered >= TOURNAMENT_QUESTION_COUNT
          },
          opponent: {
            name: opponentRow?.name ?? "",
            avatarPreset: opponentRow?.avatarPreset ?? null,
            avatarUrl: opponentRow ? await avatarUrlFor(ctx, opponentRow) : null,
            score: isA ? match.bScore : match.aScore,
            correct: isA ? match.bCorrect : match.aCorrect,
            answered: oppAnswered,
            finished: oppAnswered >= TOURNAMENT_QUESTION_COUNT
          },
          winner: match.status !== "finished" || match.winnerUserId === null ? null : match.winnerUserId === user.id ? "me" : "opponent",
          questions: questions.map((q) => ({ q: q.q, options: q.options })),
          myAnswers: myAnswerRows.map((a) => ({
            qIndex: a.qIndex,
            chosen: a.chosen,
            correct: a.correct === 1,
            points: a.points,
            correctAnswer: questions[a.qIndex]?.answer ?? -1
          })),
          questionCount: TOURNAMENT_QUESTION_COUNT,
          questionSeconds: TOURNAMENT_QUESTION_SECONDS
        }
      };
    }
  }),
  submitTournamentAnswer: defineAction({
    description: "Grades one tournament-match answer server-side (the answer key is re-derived from the match's bank + seed, graded exactly like a live duel: 100 points plus up to 50 speed bonus). Each question can be answered once. When both players finish, the match closes, the winner advances (+30 pool points) and the loser is eliminated.",
    privileged: [PrivilegedContracts.sampleBank],
    request: object({
      token: string2().min(10).max(120),
      matchId: number2().int().positive(),
      qIndex: number2().int().min(0).max(TOURNAMENT_QUESTION_COUNT - 1),
      chosen: number2().int().min(-1).max(3),
      elapsedMs: number2().int().min(0).max(60000),
      today: string2().regex(/^\d{4}-\d{2}-\d{2}$/)
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      correct: boolean2().nullable(),
      correctAnswer: number2().nullable(),
      points: number2(),
      myScore: number2(),
      myAnswered: number2(),
      matchFinished: boolean2(),
      winner: _enum(["me", "opponent"]).nullable()
    }),
    async handler(ctx, args) {
      const fail = { ok: false, correct: null, correctAnswer: null, points: 0, myScore: 0, myAnswered: 0, matchFinished: false, winner: null };
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ...fail, error: "unauthorized" };
      const db = ctx.db();
      const rows = await db.select().from(tournamentMatches).where(eq(tournamentMatches.id, args.matchId)).limit(1);
      const match = rows[0];
      if (!match || match.aUserId !== user.id && match.bUserId !== user.id) {
        return { ...fail, error: "match_not_found" };
      }
      if (match.status !== "active")
        return { ...fail, error: "match_not_active" };
      const isA = match.aUserId === user.id;
      const questions = await sampleTournamentQuestions(ctx, match);
      const question = questions[args.qIndex];
      if (!question)
        return { ...fail, error: "match_not_found" };
      const elapsedMs = Math.max(0, Math.min(args.elapsedMs, TOURNAMENT_QUESTION_SECONDS * 1000 + 5000));
      const existing = await db.select().from(tournamentAnswers).where(and(eq(tournamentAnswers.matchId, match.id), eq(tournamentAnswers.userId, user.id), eq(tournamentAnswers.qIndex, args.qIndex))).limit(1);
      if (existing[0]) {
        const cur = existing[0];
        return {
          ok: true,
          error: null,
          correct: cur.correct === 1,
          correctAnswer: question.answer,
          points: cur.points,
          myScore: isA ? match.aScore : match.bScore,
          myAnswered: isA ? match.aAnswered : match.bAnswered,
          matchFinished: false,
          winner: null
        };
      }
      const correct = args.chosen === question.answer;
      const points = duelPointsFor(correct, elapsedMs);
      await db.insert(tournamentAnswers).values({
        matchId: match.id,
        userId: user.id,
        qIndex: args.qIndex,
        chosen: args.chosen,
        correct: correct ? 1 : 0,
        points,
        elapsedMs
      });
      const myRows = await db.select().from(tournamentAnswers).where(and(eq(tournamentAnswers.matchId, match.id), eq(tournamentAnswers.userId, user.id)));
      const newScore = myRows.reduce((s, a) => s + a.points, 0);
      const newCorrect = myRows.reduce((s, a) => s + a.correct, 0);
      const newAnswered = myRows.length;
      await db.update(tournamentMatches).set(isA ? { aScore: newScore, aCorrect: newCorrect, aAnswered: newAnswered } : { bScore: newScore, bCorrect: newCorrect, bAnswered: newAnswered }).where(eq(tournamentMatches.id, match.id));
      const freshRows = await db.select().from(tournamentMatches).where(eq(tournamentMatches.id, match.id)).limit(1);
      const fresh = freshRows[0] ?? match;
      const finished = await finishTournamentMatch(ctx, fresh, args.today);
      if (finished.status === "finished") {
        await settleTournament(ctx, match.weekStart, args.today);
      }
      ctx.invalidateQueries();
      return {
        ok: true,
        error: null,
        correct,
        correctAnswer: question.answer,
        points,
        myScore: newScore,
        myAnswered: newAnswered,
        matchFinished: finished.status === "finished",
        winner: finished.status === "finished" && finished.winnerUserId !== null ? finished.winnerUserId === user.id ? "me" : "opponent" : null
      };
    }
  }),
  recordPuzzleResult: defineAction({
    description: "Records a finished puzzle-game round (Sudoku, 2048 or Minesweeper) and awards its points server-side under the platform's shared vs-computer scheme \u2014 a win pays easy 2 / normal 4 / hard 10 points, a loss pays 0, exactly like the board games against the computer; 2048 has no difficulty and pays the normal win (4) when the 2048 tile is reached. The points land in the shared pool, so puzzle play moves the student's level, rank and league like every other game.",
    request: object({
      token: tokenField,
      game: _enum(["sudoku", "g2048", "minesweeper"]),
      difficulty: _enum(["easy", "normal", "hard"]),
      won: boolean2(),
      score: number2().int().min(0).max(1e6),
      durationSec: number2().int().min(0).max(86400),
      localDate: string2().regex(/^\d{4}-\d{2}-\d{2}$/)
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), pointsAwarded: number2() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", pointsAwarded: 0 };
      let points = 0;
      if (args.won) {
        if (args.game === "g2048")
          points = 4;
        else if (args.game !== "sudoku" || args.durationSec >= 30) {
          points = args.difficulty === "easy" ? 2 : args.difficulty === "normal" ? 4 : 10;
        }
      }
      if (points > 0 || args.won) {
        await insertPoolRow(ctx, user, {
          gameType: args.game,
          points,
          bankId: "puzzle",
          subject: args.game,
          correct: args.won ? 1 : 0,
          total: 1,
          durationSec: args.durationSec,
          localDate: args.localDate
        });
      }
      ctx.invalidateQueries();
      return { ok: true, error: null, pointsAwarded: points };
    }
  }),
  equipCompanion: defineAction({
    description: "Equips (or clears with null) one companion-customization slot \u2014 hat, outfit or accessory \u2014 for the signed-in account. An item can be equipped only when the account owns it (bought in the points store) or has reached the player level that unlocks it for free; an admin-role account can equip any item (the admin unlock, no purchase and no points/level change). Errors: 'unknown_item', 'locked'.",
    request: object({
      token: string2().min(10).max(120),
      slot: _enum(["hat", "outfit", "accessory"]),
      itemId: string2().min(1).max(40).nullable()
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized" };
      const db = ctx.db();
      if (args.itemId !== null) {
        const def = COMPANION_ITEMS.find((i) => i.id === args.itemId);
        if (!def || def.slot !== args.slot)
          return { ok: false, error: "unknown_item" };
        const points = await totalGamePoints(ctx, user.id);
        const level = effectiveLevel(user.levelOverride, points);
        const owned = await db.select({ id: storePurchases.id }).from(storePurchases).where(and(eq(storePurchases.userId, user.id), eq(storePurchases.itemId, def.id))).limit(1);
        const free = user.role === "admin" || def.freeLevel !== null && level >= def.freeLevel;
        if (!owned[0] && !free)
          return { ok: false, error: "locked" };
      }
      const patch = args.slot === "hat" ? { companionHat: args.itemId } : args.slot === "outfit" ? { companionOutfit: args.itemId } : { companionAccessory: args.itemId };
      await db.update(users).set(patch).where(eq(users.id, user.id));
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  equipRobot: defineAction({
    description: "Equips (or clears with null) one robot-customization slot (outfit, glow color, signature motion/dance, hat, accessory or surrounding effect) for the signed-in account. An item can be equipped only when the account owns it (bought in the points store) or has reached the player level that unlocks it for free; an admin-role account can equip any item (the admin unlock, no purchase and no points/level change). Errors: 'unknown_item', 'locked'.",
    request: object({
      token: string2().min(10).max(120),
      slot: _enum(["outfit", "color", "anim", "hat", "accessory", "effect"]),
      itemId: string2().min(1).max(40).nullable()
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized" };
      const db = ctx.db();
      if (args.itemId !== null) {
        const def = ROBOT_ITEMS.find((i) => i.id === args.itemId);
        if (!def || def.slot !== args.slot)
          return { ok: false, error: "unknown_item" };
        const points = await totalGamePoints(ctx, user.id);
        const level = effectiveLevel(user.levelOverride, points);
        const owned = await db.select({ id: storePurchases.id }).from(storePurchases).where(and(eq(storePurchases.userId, user.id), eq(storePurchases.itemId, def.id))).limit(1);
        const free = user.role === "admin" || def.freeLevel !== null && level >= def.freeLevel;
        if (!owned[0] && !free)
          return { ok: false, error: "locked" };
      }
      const patch = args.slot === "outfit" ? { robotOutfit: args.itemId } : args.slot === "color" ? { robotColor: args.itemId } : args.slot === "anim" ? { robotAnim: args.itemId } : args.slot === "hat" ? { robotHat: args.itemId } : args.slot === "accessory" ? { robotAccessory: args.itemId } : { robotEffect: args.itemId };
      await db.update(users).set(patch).where(eq(users.id, user.id));
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  recordChallengeResult: defineAction({
    description: "Records a finished quick challenge \u2014 mental-math round, dictation round, speed-reading comprehension, an Arabic word-builder round, a completed block-programming level, a solved educational chess puzzle, a finished multiplication-tables race, the cyber-safety final quiz, the Arabic rhetoric workshop's final quiz, or the projectile-motion simulation's final quiz, or the magnet & compass lab's final quiz, or the bridge building lab's final quiz, or the photosynthesis simulation's final quiz, or the visual fractions game's final quiz, or the star map & constellations' final quiz, or the poetry & rhyme workshop's final quiz, or the advanced volcano & earthquake simulation's final quiz, or the advanced sound & waves lab's final quiz, or the energy city's final quiz, or the journey inside the living cell's final quiz, or the advanced weather simulation's final quiz, or the Arabic calligraphy workshop's final quiz, or the prime numbers adventure's classification game and final quiz, or the genetics & heredity lab's final quiz, or the fossils & dinosaurs dig's final quiz, or the ocean depths journey's final quiz, or the pendulum lab's final quiz, or the greenhouse effect simulation's final quiz, or the maps & coordinates workshop's final quiz, or the population growth simulation's final quiz, or the friction & inclines lab's final quiz, or the historic Egypt train journey's final quiz, or the tides simulation's final quiz, or the hamza & spelling workshop's final quiz, or the air pressure & balloon lab's final quiz, or the traffic city's final quiz, or the rock cycle simulation's final quiz, or the immune system simulation's final quiz, or the probability lab's final quiz, or the logic gates workshop's final quiz, or the Earth layers journey's final quiz, or the forensic science lab's final quiz, or the hieroglyphs workshop's final quiz, or the internet network simulation's final quiz, or the natural selection simulation's final quiz, or the diffusion & osmosis lab's final quiz, or the bee colony & pollination simulation's final quiz, or the codes & cryptography workshop's final quiz, or the water desalination station's final quiz, or the soil & agriculture lab's final quiz, or the voting & elections simulation's final quiz, or the budget & bank simulation's final quiz, or the home design workshop's final quiz, or the stock market simulation's final quiz, the podcast production workshop's final quiz, the restaurant management simulation's final quiz, the perfume blending lab's final quiz, the short film workshop's final quiz, or the final quiz of the football manager, music studio, game maker, emergency room, photography workshop, fashion workshop, nature reserve, Mars colony, Great Pyramid builder, desert-island survival, epidemic control, cartoon dubbing studio, race-car engineering or fantasy world builder \u2014 or a languages-section exam (per-language or mixed, including dictation) \u2014 and awards its points server-side into the shared pool: mental math, dictation, speed reading, word building, the multiplication race, the cyber-safety quiz, the rhetoric quiz, the projectile quiz, the magnet quiz, the bridge quiz, the photosynthesis quiz, the fractions quiz, the star map quiz, the poetry quiz, the volcano & quake quiz, the sound & waves quiz, the energy city quiz, the cell journey quiz, the weather simulation quiz, the calligraphy workshop quiz, the prime numbers adventure, the genetics lab quiz, the fossils dig quiz the ocean depths journey quiz, the pendulum lab quiz, the greenhouse effect simulation quiz, the maps & coordinates workshop quiz, the population growth simulation quiz, the friction & inclines lab quiz, the historic Egypt train journey quiz, the tides simulation quiz the hamza & spelling workshop quiz, the air pressure & balloon lab quiz, the traffic city quiz, the rock cycle simulation quiz, the immune system simulation quiz, the probability lab quiz the logic gates workshop quiz, the Earth layers journey quiz, the forensic science lab quiz, the hieroglyphs workshop quiz, the internet network simulation quiz the natural selection simulation quiz the diffusion & osmosis lab quiz the bee colony & pollination quiz, the codes & cryptography workshop quiz, the water desalination station quiz the soil & agriculture lab quiz, the voting & elections simulation quiz, the budget & bank simulation quiz, the home design workshop quiz, the stock market simulation quiz, the podcast production workshop quiz, the restaurant management simulation quiz, the perfume blending lab quiz, the short film workshop quiz, the fourteen wow-feature quizzes (football, music studio, game maker, emergency, photography, fashion, reserve, Mars, pyramid, island, epidemic, dubbing, race car, fantasy world), the fourteen second-wave wow-feature quizzes (Cairo metro, pharaonic restoration, air traffic control, robot race, Red Sea submarine, amusement park, Antarctic expedition, frame animation studio, Suez Canal transit, Nile dam, weather balloon, glassblowing, fish farm, hot-air balloon over Egypt) and the languages-section exams pay 2 points per correct answer / found word (a round needs at least 10 seconds before it pays, against tap farming), and a block-programming level or a chess puzzle pays a flat 5 points once per level / puzzle per day. The points move the student's level, rank and league like every other game.",
    request: object({
      token: tokenField,
      kind: _enum(["mental", "dictation", "blocks", "speedread", "wordbuild", "chesspuzzle", "multirace", "cyber", "rhetoric", "projectile", "magnet", "bridge", "photosynthesis", "fractions", "starmap", "poetry", "volcano", "soundwaves", "energycity", "celljourney", "weathersim", "calligraphy", "primes", "genetics", "fossils", "oceandepths", "pendulum", "greenhouse", "mapscoords", "population", "friction", "egypttrain", "tides", "hamza", "airpressure", "traffic", "rockcycle", "immune", "probability", "logicgates", "earthlayers", "forensic", "hieroglyphs", "internet", "naturalselection", "osmosis", "beecolony", "cryptography", "desalination", "soil", "voting", "budget", "homedesign", "stockmarket", "podcast", "restaurant", "perfume", "shortfilm", "football", "musicstudio", "gamemaker", "emergency", "photography", "fashion", "reserve", "mars", "pyramid", "island", "epidemic", "dubbing", "racecar", "fantasyworld", "cairometro", "restoration", "atc", "robotrace", "redsea", "amusement", "antarctic", "animationstudio", "suez", "dam", "weatherballoon", "glassblowing", "fishfarm", "hotairballoon", "languages"]),
      correct: number2().int().min(0).max(200),
      total: number2().int().min(1).max(200),
      durationSec: number2().int().min(0).max(86400),
      localDate: string2().regex(/^\d{4}-\d{2}-\d{2}$/),
      level: number2().int().min(1).max(50).optional()
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), pointsAwarded: number2() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", pointsAwarded: 0 };
      let points = 0;
      let ref = null;
      if (args.kind === "blocks" || args.kind === "chesspuzzle") {
        ref = `${args.kind}:${args.level ?? 1}:${args.localDate}`;
        points = args.correct >= args.total ? 5 : 0;
      } else if (args.durationSec >= 10) {
        points = Math.min(60, args.correct * 2);
      }
      if (points <= 0 && args.kind !== "blocks" && args.kind !== "chesspuzzle") {
        return { ok: true, error: null, pointsAwarded: 0 };
      }
      const awarded = await insertPoolRow(ctx, user, {
        gameType: args.kind,
        points,
        ref,
        bankId: "challenge",
        subject: args.kind,
        correct: args.correct,
        total: args.total,
        durationSec: args.durationSec,
        localDate: args.localDate
      });
      ctx.invalidateQueries();
      return { ok: true, error: null, pointsAwarded: awarded };
    }
  }),
  createContest: defineAction({
    description: "Creates a live knowledge contest on one subject bank for the signed-in account, who becomes its host and first player, and returns its id and shareable code. The contest waits in the lobby ('waiting') until the host starts it. Any still-waiting contest the host created earlier is cancelled.",
    privileged: [PrivilegedContracts.sampleBank],
    request: object({
      token: string2().min(10).max(120),
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/)
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), contestId: number2().nullable(), code: string2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", contestId: null, code: null };
      const db = ctx.db();
      await db.update(contests).set({ status: "cancelled" }).where(and(eq(contests.hostUserId, user.id), eq(contests.status, "waiting")));
      const grade = args.bankId.split("-")[0] ?? "";
      const subject = args.bankId.split("-").slice(1).join("-");
      const stage = grade.replace(/[0-9]/g, "");
      const seedBytes = new Uint8Array(4);
      crypto.getRandomValues(seedBytes);
      const seed = (seedBytes[0] << 24 | seedBytes[1] << 16 | seedBytes[2] << 8 | seedBytes[3]) >>> 0;
      const code = await makeDuelCode(ctx);
      const inserted = await db.insert(contests).values({ code, bankId: args.bankId, stage, grade, subject, seed, hostUserId: user.id }).returning({ id: contests.id });
      const row = inserted[0];
      if (!row)
        return { ok: false, error: "server_error", contestId: null, code: null };
      await db.insert(contestPlayers).values({ contestId: row.id, userId: user.id });
      ctx.invalidateQueries();
      return { ok: true, error: null, contestId: row.id, code };
    }
  }),
  listContests: defineAction({
    description: "Lists the live-contest lobby for the signed-in account: contests still waiting for players (with host name and player count), plus the id of the contest the caller is currently in (waiting or active), if any.",
    request: object({ token: string2().min(10).max(120) }),
    response: object({
      ok: boolean2(),
      myContestId: number2().nullable(),
      open: array(object({
        id: number2(),
        code: string2(),
        bankId: string2(),
        stage: string2(),
        grade: string2(),
        subject: string2(),
        hostName: string2(),
        playerCount: number2(),
        isMine: boolean2()
      }))
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, myContestId: null, open: [] };
      const db = ctx.db();
      const waiting = await db.select().from(contests).where(eq(contests.status, "waiting")).orderBy(desc(contests.id));
      const players = await db.select().from(contestPlayers);
      const countByContest = new Map;
      for (const p of players)
        countByContest.set(p.contestId, (countByContest.get(p.contestId) ?? 0) + 1);
      const open = [];
      for (const c of waiting.slice(0, 20)) {
        const host = await userRowById(ctx, c.hostUserId);
        open.push({
          id: c.id,
          code: c.code,
          bankId: c.bankId,
          stage: c.stage,
          grade: c.grade,
          subject: c.subject,
          hostName: host?.name ?? "",
          playerCount: countByContest.get(c.id) ?? 0,
          isMine: c.hostUserId === user.id
        });
      }
      const myRows = players.filter((p) => p.userId === user.id).map((p) => p.contestId);
      let myContestId = null;
      if (myRows.length > 0) {
        const mine = await db.select().from(contests).where(inArray(contests.id, myRows)).orderBy(desc(contests.id));
        const live = mine.find((c) => c.status === "waiting" || c.status === "active");
        myContestId = live ? live.id : null;
      }
      return { ok: true, myContestId, open };
    }
  }),
  joinContest: defineAction({
    description: "Joins a waiting live contest as a player. Errors: 'unauthorized', 'contest_not_found', 'already_joined', 'contest_started' (no longer in the lobby).",
    request: object({
      token: string2().min(10).max(120),
      contestId: number2().int().positive()
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized" };
      const db = ctx.db();
      const rows = await db.select().from(contests).where(eq(contests.id, args.contestId)).limit(1);
      const contest = rows[0];
      if (!contest)
        return { ok: false, error: "contest_not_found" };
      if (contest.status !== "waiting")
        return { ok: false, error: "contest_started" };
      const existing = await db.select({ id: contestPlayers.id }).from(contestPlayers).where(and(eq(contestPlayers.contestId, contest.id), eq(contestPlayers.userId, user.id))).limit(1);
      if (existing[0])
        return { ok: false, error: "already_joined" };
      await db.insert(contestPlayers).values({ contestId: contest.id, userId: user.id });
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  leaveContest: defineAction({
    description: "Leaves a contest that is still in the lobby: a player is removed from the roster; the host leaving cancels the contest for everyone.",
    request: object({
      token: string2().min(10).max(120),
      contestId: number2().int().positive()
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized" };
      const db = ctx.db();
      const rows = await db.select().from(contests).where(eq(contests.id, args.contestId)).limit(1);
      const contest = rows[0];
      if (!contest)
        return { ok: false, error: "contest_not_found" };
      if (contest.status !== "waiting")
        return { ok: false, error: "contest_started" };
      if (contest.hostUserId === user.id) {
        await db.update(contests).set({ status: "cancelled" }).where(eq(contests.id, contest.id));
      } else {
        await db.delete(contestPlayers).where(and(eq(contestPlayers.contestId, contest.id), eq(contestPlayers.userId, user.id)));
      }
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  startContest: defineAction({
    description: "Starts a waiting live contest (host only, at least 2 players): the shared 20-second-per-question clock starts now, so every player sees the same question at the same moment.",
    request: object({
      token: string2().min(10).max(120),
      contestId: number2().int().positive()
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized" };
      const db = ctx.db();
      const rows = await db.select().from(contests).where(eq(contests.id, args.contestId)).limit(1);
      const contest = rows[0];
      if (!contest)
        return { ok: false, error: "contest_not_found" };
      if (contest.hostUserId !== user.id)
        return { ok: false, error: "not_host" };
      if (contest.status !== "waiting")
        return { ok: false, error: "contest_started" };
      const players = await db.select({ id: contestPlayers.id }).from(contestPlayers).where(eq(contestPlayers.contestId, contest.id));
      if (players.length < 2)
        return { ok: false, error: "need_players" };
      await db.update(contests).set({ status: "active", startedAt: new Date }).where(eq(contests.id, contest.id));
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  getContest: defineAction({
    description: "Returns the full live state of one contest for a player in it: status, the shared-clock current question index and seconds left in its window, the questions (text and options only \u2014 never the answers) while active, every player's live score for the leaderboard, and the caller's own graded answers. Polling this keeps all clients in sync; it also settles the contest (placement points for the top three) once the last question window closes.",
    privileged: [PrivilegedContracts.sampleBank],
    request: object({
      token: string2().min(10).max(120),
      contestId: number2().int().positive()
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), contest: contestStateSchema.nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", contest: null };
      const db = ctx.db();
      const rows = await db.select().from(contests).where(eq(contests.id, args.contestId)).limit(1);
      const contest = rows[0];
      if (!contest)
        return { ok: false, error: "contest_not_found", contest: null };
      const membership = await db.select({ id: contestPlayers.id }).from(contestPlayers).where(and(eq(contestPlayers.contestId, contest.id), eq(contestPlayers.userId, user.id))).limit(1);
      if (!membership[0])
        return { ok: false, error: "not_a_player", contest: null };
      return { ok: true, error: null, contest: await contestStateFor(ctx, contest, user) };
    }
  }),
  submitContestAnswer: defineAction({
    description: "Grades one live-contest answer server-side. The answer is accepted only for the question whose 20-second window is open right now on the shared clock (a late answer returns 'too_late'); a correct answer earns 100 points plus a speed bonus of up to 50 fading across the window. Each question can be answered once per player.",
    privileged: [PrivilegedContracts.sampleBank],
    request: object({
      token: string2().min(10).max(120),
      contestId: number2().int().positive(),
      qIndex: number2().int().min(0).max(CONTEST_QUESTION_COUNT - 1),
      chosen: number2().int().min(-1).max(3),
      elapsedMs: number2().int().min(0).max(CONTEST_SECONDS_PER_Q * 1000)
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      correct: boolean2().nullable(),
      correctAnswer: number2().nullable(),
      points: number2(),
      myScore: number2(),
      myAnswered: number2()
    }),
    async handler(ctx, args) {
      const fail = { ok: false, correct: null, correctAnswer: null, points: 0, myScore: 0, myAnswered: 0 };
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ...fail, error: "unauthorized" };
      const db = ctx.db();
      const rows = await db.select().from(contests).where(eq(contests.id, args.contestId)).limit(1);
      const contest = rows[0];
      if (!contest || contest.status !== "active")
        return { ...fail, error: "contest_not_active" };
      const playerRows = await db.select().from(contestPlayers).where(and(eq(contestPlayers.contestId, contest.id), eq(contestPlayers.userId, user.id))).limit(1);
      const player = playerRows[0];
      if (!player)
        return { ...fail, error: "not_a_player" };
      const currentQ = contestCurrentQ(contest);
      if (args.qIndex !== currentQ || currentQ >= CONTEST_QUESTION_COUNT) {
        return { ...fail, error: "too_late", myScore: player.score, myAnswered: player.answered };
      }
      const existing = await db.select().from(contestAnswers).where(and(eq(contestAnswers.contestId, contest.id), eq(contestAnswers.userId, user.id), eq(contestAnswers.qIndex, args.qIndex))).limit(1);
      if (existing[0]) {
        const prev = existing[0];
        return {
          ok: true,
          error: null,
          correct: prev.correct === 1,
          correctAnswer: null,
          points: prev.points,
          myScore: player.score,
          myAnswered: player.answered
        };
      }
      const sampled = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
        bankId: contest.bankId,
        count: CONTEST_QUESTION_COUNT,
        seed: contest.seed
      });
      const question = sampled.questions[args.qIndex];
      if (!question)
        return { ...fail, error: "server_error" };
      const correct = args.chosen === question.answer;
      const elapsedMs = Math.max(0, Math.min(CONTEST_SECONDS_PER_Q * 1000, args.elapsedMs));
      const points = correct ? 100 + Math.round(50 * (1 - elapsedMs / (CONTEST_SECONDS_PER_Q * 1000))) : 0;
      await db.insert(contestAnswers).values({
        contestId: contest.id,
        userId: user.id,
        qIndex: args.qIndex,
        chosen: args.chosen,
        correct: correct ? 1 : 0,
        points,
        elapsedMs
      });
      const newScore = player.score + points;
      const newCorrect = player.correct + (correct ? 1 : 0);
      const newAnswered = player.answered + 1;
      await db.update(contestPlayers).set({
        score: newScore,
        correct: newCorrect,
        answered: newAnswered,
        totalElapsedMs: player.totalElapsedMs + elapsedMs
      }).where(eq(contestPlayers.id, player.id));
      ctx.invalidateQueries();
      return {
        ok: true,
        error: null,
        correct,
        correctAnswer: question.answer,
        points,
        myScore: newScore,
        myAnswered: newAnswered
      };
    }
  }),
  createTeamBattle: defineAction({
    description: "Opens a team-vs-team battle challenge on one subject bank for the signed-in student's team: the battle waits 'open' until another team accepts it. A team can have only one unfinished battle at a time. Errors: 'unauthorized', 'no_team', 'team_busy'.",
    request: object({
      token: string2().min(10).max(120),
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/)
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), battleId: number2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", battleId: null };
      const membership = await teamMembershipOf(ctx, user.id);
      if (!membership)
        return { ok: false, error: "no_team", battleId: null };
      const db = ctx.db();
      const busy = await db.select({ id: teamBattles.id }).from(teamBattles).where(and(or(eq(teamBattles.teamAId, membership.teamId), eq(teamBattles.teamBId, membership.teamId)), inArray(teamBattles.status, ["open", "active"]))).limit(1);
      if (busy[0])
        return { ok: false, error: "team_busy", battleId: null };
      const grade = args.bankId.split("-")[0] ?? "";
      const subject = args.bankId.split("-").slice(1).join("-");
      const stage = grade.replace(/[0-9]/g, "");
      const seedBytes = new Uint8Array(4);
      crypto.getRandomValues(seedBytes);
      const seed = (seedBytes[0] << 24 | seedBytes[1] << 16 | seedBytes[2] << 8 | seedBytes[3]) >>> 0;
      const inserted = await db.insert(teamBattles).values({
        teamAId: membership.teamId,
        bankId: args.bankId,
        stage,
        grade,
        subject,
        seed,
        createdByUserId: user.id
      }).returning({ id: teamBattles.id });
      const row = inserted[0];
      if (!row)
        return { ok: false, error: "server_error", battleId: null };
      ctx.invalidateQueries();
      return { ok: true, error: null, battleId: row.id };
    }
  }),
  listTeamBattles: defineAction({
    description: "Lists team battles for the signed-in student: open challenges from other teams (which their team can accept), and their own team's battles (open, active and recently finished) with live team scores.",
    request: object({ token: string2().min(10).max(120) }),
    response: object({
      ok: boolean2(),
      myTeamId: number2().nullable(),
      myTeamName: string2().nullable(),
      open: array(object({
        id: number2(),
        bankId: string2(),
        grade: string2(),
        subject: string2(),
        teamName: string2(),
        memberCount: number2(),
        createdByName: string2()
      })),
      mine: array(object({
        id: number2(),
        bankId: string2(),
        grade: string2(),
        subject: string2(),
        status: _enum(["open", "active", "finished", "cancelled"]),
        teamAId: number2(),
        teamBId: number2().nullable(),
        teamAName: string2(),
        teamBName: string2().nullable(),
        scoreA: number2(),
        scoreB: number2(),
        winnerTeamId: number2().nullable()
      }))
    }),
    async handler(ctx, args) {
      const empty = { ok: false, myTeamId: null, myTeamName: null, open: [], mine: [] };
      const user = await userForToken(ctx, args.token);
      if (!user)
        return empty;
      const db = ctx.db();
      const membership = await teamMembershipOf(ctx, user.id);
      const allTeams = await db.select().from(teams);
      const teamName = (id) => id === null ? null : allTeams.find((t) => t.id === id)?.name ?? "";
      const memberRows = await db.select().from(teamMembers);
      const memberCount = (id) => memberRows.filter((m) => m.teamId === id).length;
      const openRows = await db.select().from(teamBattles).where(eq(teamBattles.status, "open")).orderBy(desc(teamBattles.id));
      const open = [];
      for (const b of openRows.slice(0, 20)) {
        if (membership && b.teamAId === membership.teamId)
          continue;
        const creator = await userRowById(ctx, b.createdByUserId);
        open.push({
          id: b.id,
          bankId: b.bankId,
          grade: b.grade,
          subject: b.subject,
          teamName: teamName(b.teamAId) ?? "",
          memberCount: memberCount(b.teamAId),
          createdByName: creator?.name ?? ""
        });
      }
      let mine = [];
      if (membership) {
        const rows = await db.select().from(teamBattles).where(or(eq(teamBattles.teamAId, membership.teamId), eq(teamBattles.teamBId, membership.teamId))).orderBy(desc(teamBattles.id));
        const settled = [];
        for (const b of rows.slice(0, 12))
          settled.push(await settleTeamBattleIfDone(ctx, b));
        const plays = await db.select().from(teamBattlePlays);
        mine = settled.map((b) => ({
          id: b.id,
          bankId: b.bankId,
          grade: b.grade,
          subject: b.subject,
          status: b.status,
          teamAId: b.teamAId,
          teamBId: b.teamBId,
          teamAName: teamName(b.teamAId) ?? "",
          teamBName: teamName(b.teamBId),
          scoreA: plays.filter((p) => p.battleId === b.id && p.teamId === b.teamAId).reduce((s, p) => s + p.score, 0),
          scoreB: plays.filter((p) => p.battleId === b.id && p.teamId === b.teamBId).reduce((s, p) => s + p.score, 0),
          winnerTeamId: b.winnerTeamId
        }));
      }
      return {
        ok: true,
        myTeamId: membership?.teamId ?? null,
        myTeamName: membership ? teamName(membership.teamId) : null,
        open,
        mine
      };
    }
  }),
  acceptTeamBattle: defineAction({
    description: "Accepts another team's open battle challenge with the signed-in student's own team: the battle becomes active, its 48-hour play window starts, and the challenging team's members are notified. Errors: 'unauthorized', 'no_team', 'battle_not_found', 'own_battle', 'team_busy', 'battle_taken'.",
    request: object({
      token: string2().min(10).max(120),
      battleId: number2().int().positive()
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized" };
      const membership = await teamMembershipOf(ctx, user.id);
      if (!membership)
        return { ok: false, error: "no_team" };
      const db = ctx.db();
      const rows = await db.select().from(teamBattles).where(eq(teamBattles.id, args.battleId)).limit(1);
      const battle = rows[0];
      if (!battle)
        return { ok: false, error: "battle_not_found" };
      if (battle.teamAId === membership.teamId)
        return { ok: false, error: "own_battle" };
      if (battle.status !== "open")
        return { ok: false, error: "battle_taken" };
      const busy = await db.select({ id: teamBattles.id }).from(teamBattles).where(and(or(eq(teamBattles.teamAId, membership.teamId), eq(teamBattles.teamBId, membership.teamId)), inArray(teamBattles.status, ["open", "active"]))).limit(1);
      if (busy[0])
        return { ok: false, error: "team_busy" };
      const now = new Date;
      await db.update(teamBattles).set({
        teamBId: membership.teamId,
        status: "active",
        startedAt: now,
        deadlineAt: new Date(now.getTime() + TEAM_BATTLE_WINDOW_MS)
      }).where(eq(teamBattles.id, battle.id));
      const myTeamRows = await db.select().from(teams).where(eq(teams.id, membership.teamId)).limit(1);
      const theirMembers = await db.select({ userId: teamMembers.userId }).from(teamMembers).where(eq(teamMembers.teamId, battle.teamAId));
      for (const m of theirMembers) {
        await notify(ctx, m.userId, "team", `teambattle:${battle.id}`, { teamName: myTeamRows[0]?.name ?? "" });
      }
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  cancelTeamBattle: defineAction({
    description: "Cancels an open (not yet accepted) team battle; only a member of the challenging team can cancel it.",
    request: object({
      token: string2().min(10).max(120),
      battleId: number2().int().positive()
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized" };
      const membership = await teamMembershipOf(ctx, user.id);
      if (!membership)
        return { ok: false, error: "no_team" };
      const db = ctx.db();
      const rows = await db.select().from(teamBattles).where(eq(teamBattles.id, args.battleId)).limit(1);
      const battle = rows[0];
      if (!battle)
        return { ok: false, error: "battle_not_found" };
      if (battle.teamAId !== membership.teamId)
        return { ok: false, error: "not_your_battle" };
      if (battle.status !== "open")
        return { ok: false, error: "battle_taken" };
      await db.update(teamBattles).set({ status: "cancelled" }).where(eq(teamBattles.id, battle.id));
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  getTeamBattle: defineAction({
    description: "Returns one team battle's full state: both teams with every member's played state and score, the live team totals, the caller's own play and \u2014 while the battle is active and the caller has not played yet \u2014 the 10 shared questions (text and options only, never the answers). Reading it settles the battle (and pays the winners) once everyone has played or the 48-hour window ends.",
    privileged: [PrivilegedContracts.sampleBank],
    request: object({
      token: string2().min(10).max(120),
      battleId: number2().int().positive()
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), battle: teamBattleStateSchema.nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", battle: null };
      const db = ctx.db();
      const rows = await db.select().from(teamBattles).where(eq(teamBattles.id, args.battleId)).limit(1);
      const battle = rows[0];
      if (!battle)
        return { ok: false, error: "battle_not_found", battle: null };
      return { ok: true, error: null, battle: await teamBattleStateFor(ctx, battle, user) };
    }
  }),
  submitTeamBattlePlay: defineAction({
    description: "Submits the signed-in student's single play in an active team battle: all 10 answers at once, graded server-side from the battle's seed (100 points per correct answer). The play counts toward their team's total; submitting twice returns 'already_played'. When this play completes both teams (or the window has ended), the battle settles and the winning team's players earn 10 game points each (5 each on a draw).",
    privileged: [PrivilegedContracts.sampleBank],
    request: object({
      token: string2().min(10).max(120),
      battleId: number2().int().positive(),
      chosen: array(number2().int().min(-1).max(3)).length(TEAM_BATTLE_QUESTION_COUNT)
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      score: number2(),
      correct: number2(),
      total: number2(),
      correctAnswers: array(number2())
    }),
    async handler(ctx, args) {
      const fail = { ok: false, score: 0, correct: 0, total: TEAM_BATTLE_QUESTION_COUNT, correctAnswers: [] };
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ...fail, error: "unauthorized" };
      const membership = await teamMembershipOf(ctx, user.id);
      if (!membership)
        return { ...fail, error: "no_team" };
      const db = ctx.db();
      const rows = await db.select().from(teamBattles).where(eq(teamBattles.id, args.battleId)).limit(1);
      const battle = rows[0];
      if (!battle)
        return { ...fail, error: "battle_not_found" };
      if (battle.status !== "active")
        return { ...fail, error: "battle_not_active" };
      if (membership.teamId !== battle.teamAId && membership.teamId !== battle.teamBId) {
        return { ...fail, error: "not_your_battle" };
      }
      const existing = await db.select({ id: teamBattlePlays.id }).from(teamBattlePlays).where(and(eq(teamBattlePlays.battleId, battle.id), eq(teamBattlePlays.userId, user.id))).limit(1);
      if (existing[0])
        return { ...fail, error: "already_played" };
      const sampled = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
        bankId: battle.bankId,
        count: TEAM_BATTLE_QUESTION_COUNT,
        seed: battle.seed
      });
      let correct = 0;
      const correctAnswers = [];
      sampled.questions.forEach((q, i) => {
        correctAnswers.push(q.answer);
        if (args.chosen[i] === q.answer)
          correct++;
      });
      const score = correct * 100;
      await db.insert(teamBattlePlays).values({
        battleId: battle.id,
        userId: user.id,
        teamId: membership.teamId,
        score,
        correct,
        total: TEAM_BATTLE_QUESTION_COUNT
      });
      await settleTeamBattleIfDone(ctx, battle);
      ctx.invalidateQueries();
      return { ok: true, error: null, score, correct, total: TEAM_BATTLE_QUESTION_COUNT, correctAnswers };
    }
  }),
  createStudyRoom: defineAction({
    description: "Creates a group study room on one subject bank (optionally scoped to one lesson/topic) for the signed-in account, who becomes its host and first member, and returns its id and shareable 6-character code. The room waits in the lobby ('waiting') until the host starts it. Any still-waiting room the host created earlier is cancelled.",
    request: object({
      token: string2().min(10).max(120),
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      topic: string2().min(1).max(120).optional()
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), roomId: number2().nullable(), code: string2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", roomId: null, code: null };
      const db = ctx.db();
      await db.update(studyRooms).set({ status: "cancelled" }).where(and(eq(studyRooms.hostUserId, user.id), eq(studyRooms.status, "waiting")));
      const grade = args.bankId.split("-")[0] ?? "";
      const subject = args.bankId.split("-").slice(1).join("-");
      const stage = grade.replace(/[0-9]/g, "");
      const seedBytes = new Uint8Array(4);
      crypto.getRandomValues(seedBytes);
      const seed = (seedBytes[0] << 24 | seedBytes[1] << 16 | seedBytes[2] << 8 | seedBytes[3]) >>> 0;
      const code = await makeStudyRoomCode(ctx);
      const inserted = await db.insert(studyRooms).values({ code, bankId: args.bankId, stage, grade, subject, topic: args.topic ?? null, seed, hostUserId: user.id }).returning({ id: studyRooms.id });
      const row = inserted[0];
      if (!row)
        return { ok: false, error: "server_error", roomId: null, code: null };
      await db.insert(studyRoomMembers).values({ roomId: row.id, userId: user.id });
      ctx.invalidateQueries();
      return { ok: true, error: null, roomId: row.id, code };
    }
  }),
  joinStudyRoom: defineAction({
    description: "Joins a waiting group study room by its 6-character code. Errors: 'unauthorized', 'room_not_found', 'room_own' is not used \u2014 the host re-joining simply returns their room; 'room_full' (8 members), 'room_started' (no longer waiting), 'already_joined' returns ok with the room id so a rejoin is harmless.",
    request: object({
      token: string2().min(10).max(120),
      code: string2().trim().min(4).max(10)
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), roomId: number2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", roomId: null };
      const db = ctx.db();
      const rows = await db.select().from(studyRooms).where(eq(studyRooms.code, args.code.toUpperCase())).limit(1);
      const roomRaw = rows[0];
      if (!roomRaw)
        return { ok: false, error: "room_not_found", roomId: null };
      const room = await finishStudyRoomIfDone(ctx, roomRaw);
      const existing = await db.select({ id: studyRoomMembers.id }).from(studyRoomMembers).where(and(eq(studyRoomMembers.roomId, room.id), eq(studyRoomMembers.userId, user.id))).limit(1);
      if (existing[0])
        return { ok: true, error: null, roomId: room.id };
      if (room.status !== "waiting")
        return { ok: false, error: "room_started", roomId: null };
      const members = await db.select({ id: studyRoomMembers.id }).from(studyRoomMembers).where(eq(studyRoomMembers.roomId, room.id));
      if (members.length >= STUDY_ROOM_MAX_MEMBERS)
        return { ok: false, error: "room_full", roomId: null };
      await db.insert(studyRoomMembers).values({ roomId: room.id, userId: user.id });
      ctx.invalidateQueries();
      return { ok: true, error: null, roomId: room.id };
    }
  }),
  listStudyRooms: defineAction({
    description: "Lists the signed-in account's group study rooms: the id of their current open room (waiting or active, for resume) and their most recent finished rooms with subject, lesson, member count and their own correct count.",
    request: object({ token: tokenField }),
    response: object({
      ok: boolean2(),
      openRoomId: number2().nullable(),
      rooms: array(object({
        id: number2(),
        code: string2(),
        bankId: string2(),
        grade: string2(),
        subject: string2(),
        topic: string2().nullable(),
        status: _enum(["waiting", "active", "finished", "cancelled"]),
        memberCount: number2(),
        myCorrect: number2(),
        myAnswered: number2(),
        createdAt: string2()
      }))
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, openRoomId: null, rooms: [] };
      const db = ctx.db();
      const myMemberships = await db.select().from(studyRoomMembers).where(eq(studyRoomMembers.userId, user.id));
      if (myMemberships.length === 0)
        return { ok: true, openRoomId: null, rooms: [] };
      const roomIds = myMemberships.map((m) => m.roomId);
      const roomRows = await db.select().from(studyRooms).where(inArray(studyRooms.id, roomIds)).orderBy(desc(studyRooms.id));
      const settled = [];
      for (const r of roomRows)
        settled.push(await finishStudyRoomIfDone(ctx, r));
      const allMembers = await db.select().from(studyRoomMembers).where(inArray(studyRoomMembers.roomId, roomIds));
      const countByRoom = new Map;
      for (const m of allMembers)
        countByRoom.set(m.roomId, (countByRoom.get(m.roomId) ?? 0) + 1);
      const mineByRoom = new Map(myMemberships.map((m) => [m.roomId, m]));
      const open = settled.find((r) => r.status === "waiting" || r.status === "active");
      return {
        ok: true,
        openRoomId: open?.id ?? null,
        rooms: settled.slice(0, 12).map((r) => ({
          id: r.id,
          code: r.code,
          bankId: r.bankId,
          grade: r.grade,
          subject: r.subject,
          topic: r.topic,
          status: r.status,
          memberCount: countByRoom.get(r.id) ?? 0,
          myCorrect: mineByRoom.get(r.id)?.correct ?? 0,
          myAnswered: mineByRoom.get(r.id)?.answered ?? 0,
          createdAt: r.createdAt.toISOString()
        }))
      };
    }
  }),
  getStudyRoom: defineAction({
    description: "Returns the full live state of one group study room for a member of it: status, subject/lesson, every member's live progress (answered/correct/score, host flag), the shared questions (text and options only \u2014 never the answers) and their explanations while active, and the caller's own graded answers. Polling this keeps all members in sync; it also finishes the room (and pays the cooperative points) once everyone is done or the 30-minute cap passes.",
    privileged: [PrivilegedContracts.sampleBank],
    request: object({
      token: string2().min(10).max(120),
      roomId: number2().int().positive()
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), room: studyRoomStateSchema.nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", room: null };
      const db = ctx.db();
      const rows = await db.select().from(studyRooms).where(eq(studyRooms.id, args.roomId)).limit(1);
      const room = rows[0];
      if (!room)
        return { ok: false, error: "room_not_found", room: null };
      const membership = await db.select({ id: studyRoomMembers.id }).from(studyRoomMembers).where(and(eq(studyRoomMembers.roomId, room.id), eq(studyRoomMembers.userId, user.id))).limit(1);
      if (!membership[0])
        return { ok: false, error: "not_a_member", room: null };
      return { ok: true, error: null, room: await toStudyRoomState(ctx, room, user) };
    }
  }),
  startStudyRoom: defineAction({
    description: "Starts a waiting group study room (host only): the shared questions open for every member and the 30-minute session clock starts. Errors: 'unauthorized', 'room_not_found', 'not_host', 'room_started'.",
    request: object({
      token: string2().min(10).max(120),
      roomId: number2().int().positive()
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized" };
      const db = ctx.db();
      const rows = await db.select().from(studyRooms).where(eq(studyRooms.id, args.roomId)).limit(1);
      const room = rows[0];
      if (!room)
        return { ok: false, error: "room_not_found" };
      if (room.hostUserId !== user.id)
        return { ok: false, error: "not_host" };
      if (room.status !== "waiting")
        return { ok: false, error: "room_started" };
      await db.update(studyRooms).set({ status: "active", startedAt: new Date }).where(eq(studyRooms.id, room.id));
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  submitStudyRoomAnswer: defineAction({
    description: "Grades one group-study-room answer server-side (the answer key is re-derived from the room's bank + seed + optional lesson): a correct answer earns 100 points in the room's own score; a wrong answer or timeout (chosen = -1) earns 0. The response carries the correct answer and the question's own explanation so the group can study it together. Each question can be answered once per member \u2014 a repeat returns the original grading. When this answer completes every member's set, the room finishes and cooperative points are paid.",
    privileged: [PrivilegedContracts.sampleBank],
    request: object({
      token: string2().min(10).max(120),
      roomId: number2().int().positive(),
      qIndex: number2().int().min(0).max(STUDY_ROOM_QUESTION_COUNT - 1),
      chosen: number2().int().min(-1).max(3),
      elapsedMs: number2().int().min(0).max(600000)
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      correct: boolean2().nullable(),
      correctAnswer: number2().nullable(),
      explanation: string2().nullable(),
      points: number2(),
      myScore: number2(),
      myAnswered: number2(),
      roomFinished: boolean2()
    }),
    async handler(ctx, args) {
      const fail = { ok: false, correct: null, correctAnswer: null, explanation: null, points: 0, myScore: 0, myAnswered: 0, roomFinished: false };
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ...fail, error: "unauthorized" };
      const db = ctx.db();
      const rows = await db.select().from(studyRooms).where(eq(studyRooms.id, args.roomId)).limit(1);
      const roomRaw = rows[0];
      if (!roomRaw)
        return { ...fail, error: "room_not_found" };
      const room = await finishStudyRoomIfDone(ctx, roomRaw);
      if (room.status !== "active")
        return { ...fail, error: "room_not_active" };
      const memberRows = await db.select().from(studyRoomMembers).where(and(eq(studyRoomMembers.roomId, room.id), eq(studyRoomMembers.userId, user.id))).limit(1);
      const member = memberRows[0];
      if (!member)
        return { ...fail, error: "not_a_member" };
      const sampled = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
        bankId: room.bankId,
        count: STUDY_ROOM_QUESTION_COUNT,
        seed: room.seed,
        ...room.topic ? { topic: room.topic } : {}
      });
      const question = sampled.questions[args.qIndex];
      if (!question)
        return { ...fail, error: "server_error" };
      const existing = await db.select().from(studyRoomAnswers).where(and(eq(studyRoomAnswers.roomId, room.id), eq(studyRoomAnswers.userId, user.id), eq(studyRoomAnswers.qIndex, args.qIndex))).limit(1);
      if (existing[0]) {
        return {
          ok: true,
          error: null,
          correct: existing[0].correct === 1,
          correctAnswer: question.answer,
          explanation: question.why,
          points: existing[0].points,
          myScore: member.score,
          myAnswered: member.answered,
          roomFinished: false
        };
      }
      const correct = args.chosen === question.answer;
      const points = correct ? 100 : 0;
      const elapsedMs = Math.max(0, Math.min(args.elapsedMs, 600000));
      await db.insert(studyRoomAnswers).values({
        roomId: room.id,
        userId: user.id,
        qIndex: args.qIndex,
        chosen: args.chosen,
        correct: correct ? 1 : 0,
        points,
        elapsedMs
      });
      const newScore = member.score + points;
      const newCorrect = member.correct + (correct ? 1 : 0);
      const newAnswered = member.answered + 1;
      await db.update(studyRoomMembers).set({ score: newScore, correct: newCorrect, answered: newAnswered }).where(eq(studyRoomMembers.id, member.id));
      const updatedRows = await db.select().from(studyRooms).where(eq(studyRooms.id, room.id)).limit(1);
      const finished = await finishStudyRoomIfDone(ctx, updatedRows[0] ?? room);
      ctx.invalidateQueries();
      return {
        ok: true,
        error: null,
        correct,
        correctAnswer: question.answer,
        explanation: question.why,
        points,
        myScore: newScore,
        myAnswered: newAnswered,
        roomFinished: finished.status === "finished"
      };
    }
  }),
  leaveStudyRoom: defineAction({
    description: "Leaves a group study room: the host leaving a still-waiting room cancels it for everyone; a member leaving a waiting room is removed from the roster; leaving an active or finished room keeps the member's recorded progress (they simply stop following it) and is a no-op on the room itself.",
    request: object({
      token: string2().min(10).max(120),
      roomId: number2().int().positive()
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized" };
      const db = ctx.db();
      const rows = await db.select().from(studyRooms).where(eq(studyRooms.id, args.roomId)).limit(1);
      const room = rows[0];
      if (!room)
        return { ok: false, error: "room_not_found" };
      if (room.status === "waiting") {
        if (room.hostUserId === user.id) {
          await db.update(studyRooms).set({ status: "cancelled" }).where(eq(studyRooms.id, room.id));
        } else {
          await db.delete(studyRoomMembers).where(and(eq(studyRoomMembers.roomId, room.id), eq(studyRoomMembers.userId, user.id)));
        }
      }
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  createExamChallenge: defineAction({
    description: "Challenges one friend to the same exam: creates an exam challenge on one subject bank (optionally scoped to one lesson/topic) against exactly that friend and notifies them. Both students will answer the identical 10 seeded questions at their own pace. The two students must be friends ('not_friends'); a still-active challenge against the same friend on the same bank and lesson is returned instead of duplicated ('already_active', with its id). Exam challenges between friends award NO points, ever.",
    request: object({
      token: string2().min(10).max(120),
      friendId: number2().int().positive(),
      bankId: string2().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      topic: string2().min(1).max(120).optional()
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), challengeId: number2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", challengeId: null };
      if (args.friendId === user.id)
        return { ok: false, error: "not_friends", challengeId: null };
      if (!await areFriends(ctx, user.id, args.friendId))
        return { ok: false, error: "not_friends", challengeId: null };
      const db = ctx.db();
      const topic = args.topic ?? null;
      const existing = await db.select().from(examChallenges).where(eq(examChallenges.status, "active")).orderBy(desc(examChallenges.id));
      const dupe = existing.find((c) => c.bankId === args.bankId && c.topic === topic && (c.challengerUserId === user.id && c.opponentUserId === args.friendId || c.challengerUserId === args.friendId && c.opponentUserId === user.id));
      if (dupe) {
        const settled = await finishExamChallengeIfDone(ctx, dupe);
        if (settled.status === "active")
          return { ok: false, error: "already_active", challengeId: settled.id };
      }
      const grade = args.bankId.split("-")[0] ?? "";
      const subject = args.bankId.split("-").slice(1).join("-");
      const stage = grade.replace(/[0-9]/g, "");
      const seedBytes = new Uint8Array(4);
      crypto.getRandomValues(seedBytes);
      const seed = (seedBytes[0] << 24 | seedBytes[1] << 16 | seedBytes[2] << 8 | seedBytes[3]) >>> 0;
      const inserted = await db.insert(examChallenges).values({ bankId: args.bankId, stage, grade, subject, topic, seed, challengerUserId: user.id, opponentUserId: args.friendId }).returning({ id: examChallenges.id });
      const row = inserted[0];
      if (!row)
        return { ok: false, error: "server_error", challengeId: null };
      await notify(ctx, args.friendId, "challenge", `examchallenge:${row.id}`, { name: user.name, gameKind: "exam" });
      ctx.invalidateQueries();
      return { ok: true, error: null, challengeId: row.id };
    }
  }),
  listExamChallenges: defineAction({
    description: "Lists the signed-in student's exam challenges with friends (newest first, up to 20, stale ones settled on read): subject, lesson, the friend's name and avatar, whether the caller is the challenger, both students' answered/correct counts, the status and \u2014 once finished \u2014 whether the caller won, lost or drew. Friend exam challenges never award points.",
    request: object({ token: tokenField }),
    response: object({
      ok: boolean2(),
      challenges: array(object({
        id: number2(),
        bankId: string2(),
        grade: string2(),
        subject: string2(),
        topic: string2().nullable(),
        status: _enum(["active", "finished", "cancelled", "declined"]),
        isChallenger: boolean2(),
        friendId: number2(),
        friendName: string2(),
        friendIsAdmin: boolean2(),
        friendAvatarPreset: string2().nullable(),
        myCorrect: number2(),
        myAnswered: number2(),
        friendCorrect: number2(),
        friendAnswered: number2(),
        result: _enum(["win", "loss", "draw"]).nullable(),
        createdAt: string2(),
        finishedAt: string2().nullable()
      }))
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, challenges: [] };
      const db = ctx.db();
      const rows = await db.select().from(examChallenges).orderBy(desc(examChallenges.id));
      const mine = rows.filter((c) => c.challengerUserId === user.id || c.opponentUserId === user.id);
      const settled = [];
      for (const c of mine.slice(0, 30))
        settled.push(await finishExamChallengeIfDone(ctx, c));
      const userRows = await db.select({ id: users.id, name: users.name, avatarPreset: users.avatarPreset, role: users.role }).from(users);
      const userOf = new Map(userRows.map((u) => [u.id, u]));
      return {
        ok: true,
        challenges: settled.slice(0, 20).map((c) => {
          const isChallenger = c.challengerUserId === user.id;
          const friendId = isChallenger ? c.opponentUserId : c.challengerUserId;
          const friend = userOf.get(friendId);
          return {
            id: c.id,
            bankId: c.bankId,
            grade: c.grade,
            subject: c.subject,
            topic: c.topic,
            status: c.status,
            isChallenger,
            friendId,
            friendName: friend?.name ?? "",
            friendIsAdmin: friend?.role === "admin",
            friendAvatarPreset: friend?.avatarPreset ?? null,
            myCorrect: isChallenger ? c.challengerCorrect : c.opponentCorrect,
            myAnswered: isChallenger ? c.challengerAnswered : c.opponentAnswered,
            friendCorrect: isChallenger ? c.opponentCorrect : c.challengerCorrect,
            friendAnswered: isChallenger ? c.opponentAnswered : c.challengerAnswered,
            result: c.status !== "finished" ? null : c.winnerUserId === null ? "draw" : c.winnerUserId === user.id ? "win" : "loss",
            createdAt: c.createdAt.toISOString(),
            finishedAt: c.finishedAt ? c.finishedAt.toISOString() : null
          };
        })
      };
    }
  }),
  getExamChallenge: defineAction({
    description: "Returns the full state of one friend exam challenge for one of its two students: status, subject/lesson, both students' progress (answered/correct and total answer time), the shared questions (text and options only \u2014 never the answers), the caller's own graded answers with each answered question's explanation, and \u2014 only once the challenge is finished \u2014 the friend's graded answers too, so the client can show the full result comparison. Polling this keeps both sides in sync; it also finishes the challenge when both students are done or the 7-day window ends. No points are ever awarded.",
    privileged: [PrivilegedContracts.sampleBank],
    request: object({
      token: string2().min(10).max(120),
      challengeId: number2().int().positive()
    }),
    response: object({ ok: boolean2(), error: string2().nullable(), challenge: examChallengeStateSchema.nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized", challenge: null };
      const db = ctx.db();
      const rows = await db.select().from(examChallenges).where(eq(examChallenges.id, args.challengeId)).limit(1);
      const challenge = rows[0];
      if (!challenge || challenge.challengerUserId !== user.id && challenge.opponentUserId !== user.id) {
        return { ok: false, error: "challenge_not_found", challenge: null };
      }
      return { ok: true, error: null, challenge: await toExamChallengeState(ctx, challenge, user) };
    }
  }),
  submitExamChallengeAnswer: defineAction({
    description: "Grades one friend-exam-challenge answer server-side (the answer key is re-derived from the challenge's bank + seed + optional lesson) and returns the correct answer and the question's own explanation for the question just answered. Each question can be answered once per student \u2014 a repeat returns the original grading. When this answer completes both students' sets, the challenge finishes and the winner is decided (correct count, then total answer time). No points are awarded \u2014 friend challenges are for comparison only.",
    privileged: [PrivilegedContracts.sampleBank],
    request: object({
      token: string2().min(10).max(120),
      challengeId: number2().int().positive(),
      qIndex: number2().int().min(0).max(EXAM_CHALLENGE_QUESTION_COUNT - 1),
      chosen: number2().int().min(-1).max(3),
      elapsedMs: number2().int().min(0).max(3600000)
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      correct: boolean2().nullable(),
      correctAnswer: number2().nullable(),
      explanation: string2().nullable(),
      myCorrect: number2(),
      myAnswered: number2(),
      challengeFinished: boolean2()
    }),
    async handler(ctx, args) {
      const fail = { ok: false, correct: null, correctAnswer: null, explanation: null, myCorrect: 0, myAnswered: 0, challengeFinished: false };
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ...fail, error: "unauthorized" };
      const db = ctx.db();
      const rows = await db.select().from(examChallenges).where(eq(examChallenges.id, args.challengeId)).limit(1);
      const raw = rows[0];
      if (!raw || raw.challengerUserId !== user.id && raw.opponentUserId !== user.id) {
        return { ...fail, error: "challenge_not_found" };
      }
      const challenge = await finishExamChallengeIfDone(ctx, raw);
      if (challenge.status !== "active")
        return { ...fail, error: "challenge_not_active" };
      const isChallenger = challenge.challengerUserId === user.id;
      const sampled = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
        bankId: challenge.bankId,
        count: EXAM_CHALLENGE_QUESTION_COUNT,
        seed: challenge.seed,
        ...challenge.topic ? { topic: challenge.topic } : {}
      });
      const question = sampled.questions[args.qIndex];
      if (!question)
        return { ...fail, error: "server_error" };
      const myRows = await db.select().from(examChallengeAnswers).where(and(eq(examChallengeAnswers.challengeId, challenge.id), eq(examChallengeAnswers.userId, user.id)));
      const existing = myRows.find((a) => a.qIndex === args.qIndex);
      if (existing) {
        return {
          ok: true,
          error: null,
          correct: existing.correct === 1,
          correctAnswer: question.answer,
          explanation: question.why,
          myCorrect: myRows.filter((a) => a.correct === 1).length,
          myAnswered: myRows.length,
          challengeFinished: false
        };
      }
      const correct = args.chosen === question.answer;
      const elapsedMs = Math.max(0, Math.min(args.elapsedMs, 3600000));
      await db.insert(examChallengeAnswers).values({
        challengeId: challenge.id,
        userId: user.id,
        qIndex: args.qIndex,
        chosen: args.chosen,
        correct: correct ? 1 : 0,
        elapsedMs
      });
      const newCorrect = myRows.filter((a) => a.correct === 1).length + (correct ? 1 : 0);
      const newAnswered = myRows.length + 1;
      await db.update(examChallenges).set(isChallenger ? { challengerCorrect: newCorrect, challengerAnswered: newAnswered } : { opponentCorrect: newCorrect, opponentAnswered: newAnswered }).where(eq(examChallenges.id, challenge.id));
      const updatedRows = await db.select().from(examChallenges).where(eq(examChallenges.id, challenge.id)).limit(1);
      const finished = await finishExamChallengeIfDone(ctx, updatedRows[0] ?? challenge);
      if (finished.status === "finished" && challenge.status === "active") {
        const otherId = isChallenger ? challenge.opponentUserId : challenge.challengerUserId;
        await notify(ctx, otherId, "challenge", `examchallenge-done:${challenge.id}`, { name: user.name, gameKind: "exam" });
      }
      ctx.invalidateQueries();
      return {
        ok: true,
        error: null,
        correct,
        correctAnswer: question.answer,
        explanation: question.why,
        myCorrect: newCorrect,
        myAnswered: newAnswered,
        challengeFinished: finished.status === "finished"
      };
    }
  }),
  closeExamChallenge: defineAction({
    description: "Closes an active friend exam challenge before it starts being played out: the challenged friend declines it ('declined'), or the challenger cancels it ('cancelled'). Only possible while the OTHER student has not answered any question yet \u2014 once the friend has started their exam the challenge must be played out (it still auto-finishes at the 7-day window). Errors: 'unauthorized', 'challenge_not_found', 'challenge_not_active', 'already_started'.",
    request: object({
      token: string2().min(10).max(120),
      challengeId: number2().int().positive()
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        return { ok: false, error: "unauthorized" };
      const db = ctx.db();
      const rows = await db.select().from(examChallenges).where(eq(examChallenges.id, args.challengeId)).limit(1);
      const raw = rows[0];
      if (!raw || raw.challengerUserId !== user.id && raw.opponentUserId !== user.id) {
        return { ok: false, error: "challenge_not_found" };
      }
      const challenge = await finishExamChallengeIfDone(ctx, raw);
      if (challenge.status !== "active")
        return { ok: false, error: "challenge_not_active" };
      const isChallenger = challenge.challengerUserId === user.id;
      const otherAnswered = isChallenger ? challenge.opponentAnswered : challenge.challengerAnswered;
      if (otherAnswered > 0)
        return { ok: false, error: "already_started" };
      await db.update(examChallenges).set({ status: isChallenger ? "cancelled" : "declined" }).where(eq(examChallenges.id, challenge.id));
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  getTermFavorites: defineAction({
    description: "Returns the signed-in student's favourite term ids in the subject terms bank (the stable `<subject>-<slug>` ids of the built-in curriculum terms the student starred), across all subjects, in the order they were starred.",
    request: object({
      token: string2().min(10).max(120)
    }),
    response: object({
      favorites: array(string2())
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const db = ctx.db();
      const rows = await db.select({ termId: termFavorites.termId }).from(termFavorites).where(eq(termFavorites.userId, user.id));
      return { favorites: rows.map((r) => r.termId) };
    }
  }),
  toggleTermFavorite: defineAction({
    description: "Stars or unstars one term of the subject terms bank for the signed-in student: if the term is already a favourite it is removed, otherwise it is saved. Returns the new favourite state of the term.",
    request: object({
      token: string2().min(10).max(120),
      termId: string2().regex(/^[a-z0-9]+-[a-z0-9-]+$/).max(80)
    }),
    response: object({ ok: literal(true), favorite: boolean2() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user)
        throw new Error("auth_required");
      const db = ctx.db();
      const existing = await db.select({ id: termFavorites.id }).from(termFavorites).where(and(eq(termFavorites.userId, user.id), eq(termFavorites.termId, args.termId))).limit(1);
      if (existing[0]) {
        await db.delete(termFavorites).where(and(eq(termFavorites.userId, user.id), eq(termFavorites.termId, args.termId)));
        ctx.invalidateQueries();
        return { ok: true, favorite: false };
      }
      await db.insert(termFavorites).values({ userId: user.id, termId: args.termId, createdAt: new Date });
      ctx.invalidateQueries();
      return { ok: true, favorite: true };
    }
  })
};
export {
  Actions
};
