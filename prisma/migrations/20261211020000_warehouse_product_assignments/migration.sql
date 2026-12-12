CREATE TABLE "warehouse_product_assignments" (
    "companyId" UUID NOT NULL,
    "warehouseId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "warehouse_product_assignments_pkey" PRIMARY KEY ("companyId", "warehouseId", "productId"),
    CONSTRAINT "warehouse_product_assignments_companyId_warehouseId_fkey" FOREIGN KEY ("companyId", "warehouseId")
        REFERENCES "warehouses"("companyId", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "warehouse_product_assignments_companyId_productId_fkey" FOREIGN KEY ("companyId", "productId")
        REFERENCES "account_products"("companyId", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "warehouse_product_assignments_product_idx" ON "warehouse_product_assignments"("companyId", "productId");
