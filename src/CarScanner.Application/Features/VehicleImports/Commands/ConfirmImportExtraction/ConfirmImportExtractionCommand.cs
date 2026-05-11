using CarScanner.SharedKernel.CQRS;
using CarScanner.SharedKernel.Primitives;

namespace CarScanner.Application.Features.VehicleImports.Commands.ConfirmImportExtraction;

public sealed record ConfirmImportExtractionCommand(Guid JobId) : ICommand<Result>;
