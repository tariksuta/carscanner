using CarScanner.SharedKernel.CQRS;
using CarScanner.SharedKernel.Primitives;

namespace CarScanner.Application.Features.VehicleImports.Commands.RejectImportItem;

public sealed record RejectImportItemCommand(Guid JobId, Guid ItemId) : ICommand<Result>;
