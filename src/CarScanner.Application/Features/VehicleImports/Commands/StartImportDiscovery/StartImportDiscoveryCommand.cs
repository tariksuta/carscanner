using CarScanner.SharedKernel.CQRS;
using CarScanner.SharedKernel.Primitives;

namespace CarScanner.Application.Features.VehicleImports.Commands.StartImportDiscovery;

public sealed record StartImportDiscoveryCommand(string SourceUrl)
    : ICommand<Result<StartImportDiscoveryResult>>;

public sealed record StartImportDiscoveryResult(
    Guid JobId,
    string PageType,
    int EstimatedItemCount,
    decimal EstimatedCost);
