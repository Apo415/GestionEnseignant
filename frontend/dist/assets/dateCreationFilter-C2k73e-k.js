import{c as a}from"./index-CMzbq8Jl.js";/**
 * @license lucide-react v1.7.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const o=[["path",{d:"m21 21-4.34-4.34",key:"14j7rj"}],["circle",{cx:"11",cy:"11",r:"8",key:"4ej97u"}]],u=a("search",o);function i(r){if(r==null||r==="")return null;const t=new Date(r);if(Number.isNaN(t.getTime()))return null;const n=t.getFullYear(),e=String(t.getMonth()+1).padStart(2,"0"),c=String(t.getDate()).padStart(2,"0");return`${n}-${e}-${c}`}function f(r,t,n){const e=i(r);return e?!(t&&e<t||n&&e>n):!(t||n)}export{u as S,f as m};
