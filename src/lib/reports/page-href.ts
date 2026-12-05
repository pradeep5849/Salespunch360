import type {SearchParams} from './validation';
import {appendReportQuery} from './selection';
export function reportPageHref(raw:SearchParams,page:number){const query=new URLSearchParams();appendReportQuery(query,raw,["page"]);query.set("page",String(page));return `?${query}`}
