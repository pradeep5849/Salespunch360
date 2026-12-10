import { ZodError } from "zod";
import {branchUiEnabled} from "@/lib/branches/presentation";
import {presentBranchColumns,branchPresentationScope} from "@/lib/branches/report-presentation";
import {reportExportRows} from "@/lib/account/reports/export-data";
import {isReportResultLimitError,REPORT_RESULT_LIMIT_EXCEEDED,REPORT_RESULT_LIMIT_MESSAGE} from "@/lib/account/reports/errors";
import {formatReport} from "@/lib/account/reports/display";
import {resolveDisplayPreferences} from "@/lib/account/display-preferences";
import{NextRequest,NextResponse}from"next/server";import{db}from"@/lib/db";import{requirePermission}from"@/lib/auth/authorization";import{exportCsv,exportExcel,exportPdf}from"@/lib/account/financial-reports";import{runFinancialReport}from"@/lib/account/reports/service";export async function GET(req:NextRequest,{params}:{params:Promise<{report:string;format:string}>}){const{report,format}=await params,a=await requirePermission("ACCOUNT_REPORTS"),q=req.nextUrl.searchParams,filter=Object.fromEntries([...q].filter(([key,v])=>key!=="generate"&&v));let raw:Awaited<ReturnType<typeof runFinancialReport>>;try {
  raw = await runFinancialReport(report, filter);
} catch (error) {
  if (isReportResultLimitError(error)) {
    return NextResponse.json(
      { error: REPORT_RESULT_LIMIT_EXCEEDED, message: REPORT_RESULT_LIMIT_MESSAGE },
      { status: 422 },
    );
  }
  if (error instanceof ZodError ||
      (error instanceof Error && error.message === "REPORT_FILTER_NOT_SUPPORTED")) {
    return NextResponse.json(
      { error: "INVALID_REPORT_FILTER", message: "Check the report filters and try again." },
      { status: 400 },
    );
  }
  throw error;
}
const settings=await db.accountSettings.findUnique({where:{companyId:a.companyId!},select:{baseCurrency:true,displayDecimalPlaces:true,dateFormat:true,appLanguage:true}}),company=await db.company.findUniqueOrThrow({where:{id:a.companyId!},select:{name:true,_count:{select:{branches:true}}}}),data=presentBranchColumns(formatReport(raw,resolveDisplayPreferences(settings),true),branchUiEnabled(company._count?.branches)),scopeLabel=branchPresentationScope(q.toString(),branchUiEnabled(company._count?.branches)),filename=report.replace(/[^a-z-]/g,"");if(format==="csv")return new NextResponse(exportCsv(data.columns,reportExportRows(data,scopeLabel)),{headers:{"content-type":"text/csv; charset=utf-8","content-disposition":`attachment; filename="${filename}.csv"`}});if(format==="xlsx")return new NextResponse(new Uint8Array(await exportExcel({title:data.title,company:company.name,filter:scopeLabel,columns:data.columns,rows:reportExportRows(data,scopeLabel)})),{headers:{"content-type":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","content-disposition":`attachment; filename="${filename}.xlsx"`}});if(format==="pdf")return new NextResponse(new Uint8Array(await exportPdf({title:data.title,company:company.name,columns:data.columns,rows:reportExportRows(data,scopeLabel)})),{headers:{"content-type":"application/pdf","content-disposition":`attachment; filename="${filename}.pdf"`}});return NextResponse.json({error:"UNKNOWN_FORMAT"},{status:404});}
