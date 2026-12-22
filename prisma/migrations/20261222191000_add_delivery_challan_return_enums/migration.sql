-- Additive enum extensions only. No table alterations, drops, or data rewrites.
ALTER TYPE "AccountModule" ADD VALUE IF NOT EXISTS 'DELIVERY_CHALLAN_RETURN';
ALTER TYPE "CommercialDocumentType" ADD VALUE IF NOT EXISTS 'DELIVERY_CHALLAN_RETURN';
ALTER TYPE "StockMovementType" ADD VALUE IF NOT EXISTS 'DELIVERY_CHALLAN_RETURN_IN';
