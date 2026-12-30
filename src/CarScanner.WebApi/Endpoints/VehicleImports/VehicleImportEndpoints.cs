using CarScanner.Application.Abstraction.AI.Models;
using CarScanner.Application.Features.VehicleImports.Commands.CancelImportJob;
using CarScanner.Application.Features.VehicleImports.Commands.CommitImport;
using CarScanner.Application.Features.VehicleImports.Commands.ConfirmImportExtraction;
using CarScanner.Application.Features.VehicleImports.Commands.RejectImportItem;
using CarScanner.Application.Features.VehicleImports.Commands.StartImportDiscovery;
using CarScanner.Application.Features.VehicleImports.Commands.UpdateImportItem;
using CarScanner.Application.Features.VehicleImports.Queries.GetImportJob;
using CarScanner.Application.Features.VehicleImports.Queries.ListImportItems;
using CarScanner.Application.Features.VehicleImports.Queries.ListImportJobs;
using MediatR;
using Microsoft.AspNetCore.Mvc;

namespace CarScanner.WebApi.Endpoints.VehicleImports;

public static class VehicleImportEndpoints
{
    public static IEndpointRouteBuilder MapVehicleImportEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/vehicle-imports")
            .WithTags("VehicleImports")
            .RequireAuthorization();

        group.MapPost("/", StartDiscovery);
        group.MapPost("/{jobId:guid}/confirm", ConfirmExtraction);
        group.MapPost("/{jobId:guid}/cancel", CancelJob);
        group.MapGet("/{jobId:guid}", GetJob);
        group.MapGet("/", ListJobs);
        group.MapGet("/{jobId:guid}/items", ListItems);
        group.MapPut("/{jobId:guid}/items/{itemId:guid}", UpdateItem);
        group.MapPost("/{jobId:guid}/items/{itemId:guid}/reject", RejectItem);
        group.MapPost("/{jobId:guid}/commit", CommitJob);

        return app;
    }

    private static async Task<IResult> StartDiscovery(
        StartImportDiscoveryRequest request,
        ISender sender,
        CancellationToken cancellationToken)
    {
        var result = await sender.Send(new StartImportDiscoveryCommand(request.SourceUrl), cancellationToken);
        return result.Match(
            success => Results.Created($"/api/vehicle-imports/{success.JobId}", success),
            error => Results.BadRequest(error));
    }

    private static async Task<IResult> ConfirmExtraction(
        Guid jobId,
        ISender sender,
        CancellationToken cancellationToken)
    {
        var result = await sender.Send(new ConfirmImportExtractionCommand(jobId), cancellationToken);
        return result.Match(
            () => Results.Accepted(),
            error => Results.BadRequest(error));
    }

    private static async Task<IResult> CancelJob(
        Guid jobId,
        ISender sender,
        CancellationToken cancellationToken)
    {
        var result = await sender.Send(new CancelImportJobCommand(jobId), cancellationToken);
        return result.Match(
            () => Results.NoContent(),
            error => Results.BadRequest(error));
    }

    private static async Task<IResult> GetJob(
        Guid jobId,
        ISender sender,
        CancellationToken cancellationToken)
    {
        var result = await sender.Send(new GetImportJobQuery(jobId), cancellationToken);
        return result.Match(
            success => Results.Ok(success),
            error => Results.NotFound(error));
    }

    private static async Task<IResult> ListJobs(
        ISender sender,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var result = await sender.Send(new ListImportJobsQuery(page, pageSize), cancellationToken);
        return result.Match(
            success => Results.Ok(success),
            error => Results.BadRequest(error));
    }

    private static async Task<IResult> ListItems(
        Guid jobId,
        ISender sender,
        CancellationToken cancellationToken)
    {
        var result = await sender.Send(new ListImportItemsQuery(jobId), cancellationToken);
        return result.Match(
            success => Results.Ok(success),
            error => Results.NotFound(error));
    }

    private static async Task<IResult> UpdateItem(
        Guid jobId,
        Guid itemId,
        VehicleExtractDto payload,
        ISender sender,
        CancellationToken cancellationToken)
    {
        var result = await sender.Send(new UpdateImportItemCommand(jobId, itemId, payload), cancellationToken);
        return result.Match(
            () => Results.NoContent(),
            error => Results.BadRequest(error));
    }

    private static async Task<IResult> RejectItem(
        Guid jobId,
        Guid itemId,
        ISender sender,
        CancellationToken cancellationToken)
    {
        var result = await sender.Send(new RejectImportItemCommand(jobId, itemId), cancellationToken);
        return result.Match(
            () => Results.NoContent(),
            error => Results.BadRequest(error));
    }

    private static async Task<IResult> CommitJob(
        Guid jobId,
        CommitImportRequest request,
        ISender sender,
        CancellationToken cancellationToken)
    {
        var result = await sender.Send(
            new CommitImportCommand(jobId, request.SelectedItemIds),
            cancellationToken);
        return result.Match(
            success => Results.Ok(success),
            error => Results.BadRequest(error));
    }
}

public sealed record StartImportDiscoveryRequest(string SourceUrl);

public sealed record CommitImportRequest(IReadOnlyList<Guid> SelectedItemIds);
