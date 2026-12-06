import { DEFAULT_THRESHOLDS, resolveThresholds } from './classify.js'
import { createDeviceTierStore } from './store.js'
import type { DeviceTierStoreOptions } from './store.js'
import type {
  DeviceTypeCaptureResult,
  ThresholdOverrides,
  Tier
} from './types.js'

/** The element methods this module uses (an `HTMLElement` fits). */
export interface AttributeTarget {
  setAttribute: (name: string, value: string) => void
  removeAttribute: (name: string) => void
}

export interface DocumentAttributeOptions {
  /** Element to set the attributes on. Default `document.documentElement`. */
  element?: AttributeTarget
  /** Attribute name prefix. Default `'data-device-'`. */
  prefix?: string
}

/**
 * The attributes set on the element (without prefix). Values that are
 * unknown are removed rather than set. The inline script sets the same ones.
 */
export const documentAttributes = (
  result: DeviceTypeCaptureResult
): Record<string, string | null> => {
  const asText = (value: boolean | null): string | null =>
    value === null ? null : String(value)
  return {
    tier: result.tier,
    'hardware-tier': result.deviceTier,
    'network-tier': result.networkTier,
    'image-quality': result.hints.imageQuality,
    animations: result.hints.animations,
    'save-data': asText(result.tierDetails.saveDataMode),
    'reduced-motion': asText(result.preferences.reducedMotion)
  }
}

interface DocumentGlobals {
  document?: { documentElement?: AttributeTarget }
}

const defaultElement = (): AttributeTarget | undefined =>
  (globalThis as unknown as DocumentGlobals).document?.documentElement

/**
 * Put the result on an element as data attributes, so plain CSS can adapt:
 * `[data-device-animations="none"] .hero { animation: none }`.
 * Does nothing where there is no document (servers, workers).
 */
export const applyToDocument = (
  result: DeviceTypeCaptureResult,
  options: DocumentAttributeOptions = {}
): void => {
  const element = options.element ?? defaultElement()
  if (element === undefined) return
  const prefix = options.prefix ?? 'data-device-'
  for (const [name, value] of Object.entries(documentAttributes(result))) {
    if (value === null) element.removeAttribute(prefix + name)
    else element.setAttribute(prefix + name, value)
  }
}

/**
 * Apply the attributes now and keep them current as the network (and, with
 * `performanceMonitor`, the measured performance) changes. Returns a
 * function that stops updating.
 */
export const bindToDocument = (
  options: DeviceTierStoreOptions & DocumentAttributeOptions = {}
): (() => void) => {
  const { element, prefix, ...storeOptions } = options
  const target = { element, prefix }
  const store = createDeviceTierStore(storeOptions)
  applyToDocument(store.getSnapshot(), target)
  return store.subscribe(() => {
    applyToDocument(store.getSnapshot(), target)
  })
}

export interface InlineScriptOptions {
  /** Attribute name prefix. Default `'data-device-'`. */
  prefix?: string
  thresholds?: ThresholdOverrides
  unknownAs?: Exclude<Tier, 'unknown'>
}

/**
 * The classifier as a dependency-free ES5 function, for the inline script.
 * Its output is checked against `deviceTypeCapture` + `applyToDocument` in
 * the tests, so the two cannot drift apart.
 */
const INLINE_SOURCE = `function(d,n,w,T,P,U){try{
var c=n.connection||{},num=function(v){return typeof v==='number'&&isFinite(v)&&v>=0?v:null};
var cores=num(n.hardwareConcurrency),mem=num(n.deviceMemory);if(cores===0)cores=null;if(mem===0)mem=null;
var et=typeof c.effectiveType==='string'?c.effectiveType.trim().toLowerCase():null;if(['slow-2g','2g','3g','4g'].indexOf(et)<0)et=null;
var rtt=num(c.rtt),sd=typeof c.saveData==='boolean'?c.saveData:null,D=T.device,N=T.network;
var dt,nt,t,R={'low-end':0,'mid-range':1,'high-end':2};
if(cores===null&&mem===null)dt='unknown';else if((cores!==null&&cores<=D.lowMaxCores)||(mem!==null&&mem<=D.lowMaxMemoryGB))dt='low-end';else if(mem===null)dt='unknown';else dt=(cores===null||cores>=D.highMinCores)&&mem>=D.highMinMemoryGB?'high-end':'mid-range';
if(sd===true&&N.saveDataIsLow)nt='low-end';else if(et!==null)nt=N.lowEffectiveTypes.indexOf(et)>=0?'low-end':N.highEffectiveTypes.indexOf(et)>=0?'high-end':'mid-range';else if(rtt!==null)nt=rtt>=N.lowMinRtt?'low-end':rtt<=N.highMaxRtt?'high-end':'mid-range';else nt='unknown';
if(dt!=='unknown'&&nt!=='unknown')t=R[dt]<=R[nt]?dt:nt;else if(dt!=='unknown')t=dt;else t=nt==='low-end'?'low-end':'unknown';
if(t==='unknown'&&U)t=U;
var mq=function(f){try{if(w.matchMedia('('+f+': reduce)').matches)return true;if(w.matchMedia('('+f+': no-preference)').matches)return false}catch(x){}return null};
var rm=typeof w.matchMedia==='function'?mq('prefers-reduced-motion'):null,rd=typeof w.matchMedia==='function'?mq('prefers-reduced-data'):null,save=sd===true||rd===true;
var a={tier:t,'hardware-tier':dt,'network-tier':nt,'image-quality':save||t==='low-end'?'low':t==='high-end'?'high':'medium',animations:rm===true?'none':t==='low-end'?'reduced':'full','save-data':sd===null?null:String(sd),'reduced-motion':rm===null?null:String(rm)};
var e=d.documentElement;for(var k in a)if(a[k]===null)e.removeAttribute(P+k);else e.setAttribute(P+k,a[k]);
}catch(x){}}`

/**
 * A small classic script that sets the same data attributes before the
 * first paint, so CSS that depends on them does not flash. Put it in a
 * `<script>` tag in the `<head>`; call `bindToDocument` later to keep the
 * attributes current. Uses the same thresholds as `deviceTypeCapture`
 * (the GPU tier and measured performance are only added by `bindToDocument`).
 * If you use a Content Security Policy, allow it with a nonce or hash.
 */
export const getInlineScript = (options: InlineScriptOptions = {}): string => {
  const thresholds =
    options.thresholds === undefined
      ? DEFAULT_THRESHOLDS
      : resolveThresholds(options.thresholds)
  const args = [
    JSON.stringify(thresholds),
    JSON.stringify(options.prefix ?? 'data-device-'),
    JSON.stringify(options.unknownAs ?? null)
  ].join(',')
  return `;(${INLINE_SOURCE.replace(/\n/g, '')})(document,navigator,window,${args});`
}
