using CarScanner.SharedKernel.CQRS;
using CarScanner.SharedKernel.Primitives;

namespace CarScanner.Application.Features.VehicleImports.Commands.CancelImportJob;

public sealed record CancelImportJobCommand(Guid JobId) : ICommand<Result>;
