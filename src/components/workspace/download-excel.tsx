import {ReportResults} from "./report-session";
import {appendReportQuery} from "@/lib/reports/selection";
import type { SearchParams } from "@/lib/reports/validation";

export {wasReportGenerated as reportQueryWasRun} from "@/lib/reports/request";

export function DownloadExcel({report,params,ready=false}:{report:string;params:SearchParams;ready?:boolean}){
  if(!ready)return null;
  const query=new URLSearchParams();
  appendReportQuery(query,params,["page"]);
  return <ReportResults notice={false}><a className="download-excel" href={`/api/reports/${report}/excel?${query}`}>Download Excel</a></ReportResults>;
}
