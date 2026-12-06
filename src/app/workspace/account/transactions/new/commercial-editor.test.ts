import{describe,expect,it}from"vitest";import{changeCommercialLineType,commercialLinePayload,newCommercialLine,resolveInitialCommercialDocumentType}from"./commercial-editor";import{availableCommercialDocumentTypes}from"@/lib/account/commercial";
describe("commercial editor module types",()=>{
 it("starts with a purchase type for a purchase-only company",()=>expect(availableCommercialDocumentTypes(["PURCHASES","PURCHASE_BILLS"],()=>true)[0]).toBe("PURCHASE_BILL"));
 it("starts with a sales type for a sales-only company",()=>expect(availableCommercialDocumentTypes(["SALES"],()=>true)[0]).toBe("SALES_INVOICE"));
 it("has no create type when both parents are disabled",()=>expect(availableCommercialDocumentTypes(["CREDIT_NOTE","DEBIT_NOTE"],()=>true)).toEqual([]));
 it("requires parent and child module chains",()=>expect(availableCommercialDocumentTypes(["SALES","CREDIT_NOTE","PURCHASES","DEBIT_NOTE"],()=>true)).toEqual(["SALES_INVOICE","CREDIT_NOTE","DEBIT_NOTE"]));
 it.each([["SALES_INVOICE",["SALES"]],["CREDIT_NOTE",["SALES","CREDIT_NOTE"]],["PURCHASE_BILL",["PURCHASES","PURCHASE_BILLS"]]] as const)("preselects allowed %s",(requested,modules)=>{const available=availableCommercialDocumentTypes([...modules],()=>true);expect(resolveInitialCommercialDocumentType(available,requested)).toBe(requested)});
 it("defaults only when no type is requested and preserves unavailable explicit requests",()=>{const available=availableCommercialDocumentTypes(["SALES"],()=>true);expect(resolveInitialCommercialDocumentType(available)).toBe("SALES_INVOICE");expect(resolveInitialCommercialDocumentType(available,"NOT_REAL")).toBe("");expect(resolveInitialCommercialDocumentType(available,"DELIVERY_CHALLAN")).toBe("")});
 it("omits blank master-backed tax but preserves explicit zero",()=>{expect(commercialLinePayload(newCommercialLine("PRODUCT")).taxRate).toBeUndefined();expect(commercialLinePayload({...newCommercialLine("PRODUCT"),taxRate:"0"}).taxRate).toBe("0")});
 it("keeps CUSTOM at a safe explicit zero",()=>expect(commercialLinePayload(newCommercialLine()).taxRate).toBe("0"));
 it("clears stale custom tax and source when changing to a master-backed line",()=>{const changed=changeCommercialLineType({...newCommercialLine(),taxRate:"12",sourceId:"old-product"},"SERVICE");expect(changed.taxRate).toBe("");expect(changed.sourceId).toBe("")});
});
