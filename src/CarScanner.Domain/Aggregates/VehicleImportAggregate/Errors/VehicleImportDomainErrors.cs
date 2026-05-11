using CarScanner.SharedKernel.Primitives;

namespace CarScanner.Domain.Aggregates.VehicleImportAggregate.Errors;

public static class VehicleImportDomainErrors
{
    public static DomainError NotFound(Guid id) =>
        DomainError.NotFound("VehicleImportJob", id);

    public static DomainError ItemNotFound(Guid id) =>
        DomainError.NotFound("VehicleImportItem", id);

    public static readonly DomainError InvalidTenant =
        DomainError.Validation("VehicleImport.InvalidTenant", "Tenant id is required.");

    public static readonly DomainError InvalidSourceUrl =
        DomainError.Validation("VehicleImport.InvalidSourceUrl", "Source URL is required and must be a valid absolute URL.");

    public static readonly DomainError NoDetailUrls =
        DomainError.Validation("VehicleImport.NoDetailUrls", "Discovery returned no vehicle detail URLs.");

    public static readonly DomainError InvalidEstimate =
        DomainError.Validation("VehicleImport.InvalidEstimate", "Estimated cost cannot be negative.");

    public static readonly DomainError InvalidExtractionPayload =
        DomainError.Validation("VehicleImport.InvalidExtractionPayload", "Extraction payload is required.");

    public static readonly DomainError InvalidStateTransition =
        new("VehicleImport.InvalidStateTransition", "The requested operation is not valid for the current job status.");

    public static readonly DomainError ItemNotInExtractedState =
        new("VehicleImport.ItemNotInExtractedState", "Only extracted or edited items can be modified.");

    public static readonly DomainError ItemAlreadyTerminal =
        new("VehicleImport.ItemAlreadyTerminal", "The item has already reached a terminal state.");
}
