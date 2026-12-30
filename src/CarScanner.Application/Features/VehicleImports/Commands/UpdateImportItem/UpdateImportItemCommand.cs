using CarScanner.Application.Abstraction.AI.Models;
using CarScanner.SharedKernel.CQRS;
using CarScanner.SharedKernel.Primitives;

namespace CarScanner.Application.Features.VehicleImports.Commands.UpdateImportItem;

public sealed record UpdateImportItemCommand(
    Guid JobId,
    Guid ItemId,
    VehicleExtractDto Payload) : ICommand<Result>;
